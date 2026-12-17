// All SQL lives here. Routes call these functions and never write SQL themselves.
// Values are always passed as bound parameters, never pasted into the SQL text.
import { REPORT_STATUSES } from '../src/js/logic.js';
import { inTransaction } from './db.js';

const INSERT_COLUMNS = ['report_id', 'user_id', 'item_type', 'item_name', 'description', 'category', 'color', 'brand', 'location', 'report_date', 'date_lost_found', 'photo_reference', 'reward_amount', 'status'];
const REPORT_COLUMNS = ['item_type', 'item_name', 'description', 'category', 'color', 'brand', 'location', 'date_lost_found', 'photo_reference', 'reward_amount', 'status'];

export const createRepository = (db) => {
  const one = (sql, ...params) => db.prepare(sql).get(...params) ?? null;
  const all = (sql, ...params) => db.prepare(sql).all(...params);
  const run = (sql, ...params) => db.prepare(sql).run(...params);

  const repo = {
    // ----- users -----
    createUser: ({ full_name, email, password_hash, role = 'user' }) => {
      const { lastInsertRowid } = run('INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)', full_name, email, password_hash, role);
      return repo.findUserById(Number(lastInsertRowid));
    },
    findUserById: (id) => one('SELECT * FROM users WHERE user_id = ?', id),
    findUserByEmail: (email) => one('SELECT * FROM users WHERE email = ?', email),
    listUsers: () => all('SELECT user_id, full_name, email, role, account_status FROM users ORDER BY user_id'),
    setAccountStatus: (id, status) => run('UPDATE users SET account_status = ? WHERE user_id = ?', status, id).changes > 0,

    // ----- reports -----
    allReports: () => all('SELECT * FROM item_reports'),
    findReport: (id) => one('SELECT * FROM item_reports WHERE report_id = ?', id),
    reportsByUser: (userId) => all('SELECT * FROM item_reports WHERE user_id = ? ORDER BY report_id DESC', userId),
    insertReport: (fields) => {
      const row = { report_id: null, color: '', brand: '', photo_reference: null, reward_amount: null, status: 'Reported', ...fields };
      const { lastInsertRowid } = db
        .prepare(`INSERT INTO item_reports (${INSERT_COLUMNS.join(', ')}) VALUES (${INSERT_COLUMNS.map(() => '?').join(', ')})`)
        .run(...INSERT_COLUMNS.map((column) => row[column] ?? null)); // column names come only from the list above
      return repo.findReport(Number(lastInsertRowid));
    },
    updateReport: (id, fields) => {
      const keys = Object.keys(fields);
      const unknown = keys.find((key) => !REPORT_COLUMNS.includes(key));
      if (unknown) throw new Error(`Unknown report column: ${unknown}`); // column names come only from this allowed list
      if (keys.length > 0) {
        db.prepare(`UPDATE item_reports SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE report_id = ?`).run(...keys.map((key) => fields[key] ?? null), id);
      }
      return repo.findReport(id);
    },
    removeReport: (id) => run('DELETE FROM item_reports WHERE report_id = ?', id).changes > 0,

    // ----- matches -----
    clearMatches: (reportId) => run('DELETE FROM matches WHERE lost_report_id = ? OR found_report_id = ?', reportId, reportId),
    insertMatch: (lostId, foundId, score) => run('INSERT OR IGNORE INTO matches (lost_report_id, found_report_id, match_score) VALUES (?, ?, ?)', lostId, foundId, score),
    matchesForUser: (userId) => all(`${MATCH_SELECT} WHERE l.user_id = ? ORDER BY m.match_id DESC`, userId),
    allMatches: () => all(`${MATCH_SELECT} ORDER BY m.match_id DESC`),

    // ----- claims -----
    insertClaim: ({ report_id, claimant_user_id, proof_description, proof_attachment = null }) => {
      const { lastInsertRowid } = run('INSERT INTO claims (report_id, claimant_user_id, proof_description, proof_attachment) VALUES (?, ?, ?, ?)', report_id, claimant_user_id, proof_description, proof_attachment);
      return repo.findClaim(Number(lastInsertRowid));
    },
    findClaim: (id) => one('SELECT * FROM claims WHERE claim_id = ?', id),
    hasOpenClaim: (reportId) => one("SELECT 1 AS found FROM claims WHERE report_id = ? AND claim_status IN ('Pending', 'Pending Info')", reportId) !== null,
    claimsByUser: (userId) => all(`${CLAIM_SELECT} WHERE c.claimant_user_id = ? ORDER BY c.claim_id DESC`, userId),
    listClaims: (status) => (status ? all(`${CLAIM_SELECT} WHERE c.claim_status = ? ORDER BY c.claim_id DESC`, status) : all(`${CLAIM_SELECT} ORDER BY c.claim_id DESC`)),
    // The decision and the item's new status are saved together or not at all.
    decideClaim: (id, decision, reportStatus) => inTransaction(db, () => {
      run("UPDATE claims SET claim_status = ?, decision_date = datetime('now', 'localtime') WHERE claim_id = ?", decision, id);
      const claim = repo.findClaim(id);
      run('UPDATE item_reports SET status = ? WHERE report_id = ?', reportStatus, claim.report_id);
      return claim;
    }),

    // ----- logs and summary -----
    log: (userId, reportId, action) => run('INSERT INTO activity_logs (user_id, report_id, action) VALUES (?, ?, ?)', userId ?? null, reportId ?? null, action),
    recentLogs: (limit = 50) => all(`
      SELECT g.log_id, g.action, g.action_date, g.report_id, g.user_id, u.full_name
      FROM activity_logs g LEFT JOIN users u ON u.user_id = g.user_id ORDER BY g.log_id DESC LIMIT ?`, limit),
    summary: (days = 7) => {
      const since = `-${days - 1} days`;
      const count = (rows, key, keys) => Object.fromEntries(keys.map((k) => [k, rows.find((r) => r[key] === k)?.count ?? 0]));
      return {
        period_days: days,
        new_reports: count(all("SELECT item_type, COUNT(*) AS count FROM item_reports WHERE report_date >= date('now', 'localtime', ?) GROUP BY item_type", since), 'item_type', ['lost', 'found']),
        claims: count(all('SELECT claim_status, COUNT(*) AS count FROM claims GROUP BY claim_status'), 'claim_status', ['Pending', 'Approved', 'Rejected', 'Pending Info']),
        items_by_status: count(all('SELECT status, COUNT(*) AS count FROM item_reports GROUP BY status'), 'status', REPORT_STATUSES),
        matches: one('SELECT COUNT(*) AS count FROM matches').count
      };
    }
  };
  return repo;
};

const MATCH_SELECT = `
  SELECT m.match_id, m.match_score, m.notification_status,
         l.report_id AS lost_report_id, l.item_name AS lost_item_name,
         f.report_id AS found_report_id, f.item_name AS found_item_name, f.location AS found_location, f.date_lost_found AS found_date
  FROM matches m
  JOIN item_reports l ON l.report_id = m.lost_report_id
  JOIN item_reports f ON f.report_id = m.found_report_id`;

const CLAIM_SELECT = `
  SELECT c.claim_id, c.report_id, c.claimant_user_id, c.proof_description, c.claim_status, c.decision_date,
         r.item_name, r.location, u.full_name AS claimant_name, u.email AS claimant_email
  FROM claims c
  JOIN item_reports r ON r.report_id = c.report_id
  JOIN users u ON u.user_id = c.claimant_user_id`;
