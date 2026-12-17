// SQLite database: opens the file and creates the tables from the ERD if they are missing.
// Uses the SQLite that is built into Node (node:sqlite), so nothing has to be compiled or installed.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  user_id        INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name      TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended'))
);

CREATE TABLE IF NOT EXISTS item_reports (
  report_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL REFERENCES users (user_id),
  item_type       TEXT NOT NULL CHECK (item_type IN ('lost', 'found')),
  item_name       TEXT NOT NULL,
  description     TEXT NOT NULL,
  category        TEXT NOT NULL,
  color           TEXT NOT NULL DEFAULT '',
  brand           TEXT NOT NULL DEFAULT '',
  location        TEXT NOT NULL,
  report_date     TEXT NOT NULL DEFAULT (date('now', 'localtime')),
  date_lost_found TEXT NOT NULL,
  photo_reference TEXT,
  reward_amount   REAL CHECK (reward_amount IS NULL OR reward_amount >= 0),
  status          TEXT NOT NULL DEFAULT 'Reported' CHECK (status IN ('Reported', 'Claim Pending', 'Claimed', 'Archived'))
);

CREATE TABLE IF NOT EXISTS matches (
  match_id            INTEGER PRIMARY KEY AUTOINCREMENT,
  lost_report_id      INTEGER NOT NULL REFERENCES item_reports (report_id) ON DELETE CASCADE,
  found_report_id     INTEGER NOT NULL REFERENCES item_reports (report_id) ON DELETE CASCADE,
  match_score         INTEGER NOT NULL,
  match_status        TEXT NOT NULL DEFAULT 'Suggested',
  notification_status TEXT NOT NULL DEFAULT 'Sent' CHECK (notification_status IN ('Pending', 'Sent')),
  UNIQUE (lost_report_id, found_report_id)
);

CREATE TABLE IF NOT EXISTS claims (
  claim_id          INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id         INTEGER NOT NULL REFERENCES item_reports (report_id) ON DELETE CASCADE,
  claimant_user_id  INTEGER NOT NULL REFERENCES users (user_id),
  proof_description TEXT NOT NULL,
  proof_attachment  TEXT,
  claim_status      TEXT NOT NULL DEFAULT 'Pending' CHECK (claim_status IN ('Pending', 'Approved', 'Rejected', 'Pending Info')),
  decision_date     TEXT
);

CREATE TABLE IF NOT EXISTS activity_logs (
  log_id      INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER REFERENCES users (user_id),
  report_id   INTEGER REFERENCES item_reports (report_id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  action_date TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
`;

export const openDatabase = (file) => {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON'); // SQLite ignores foreign keys unless this is switched on
  db.exec(SCHEMA);
  return db;
};

// Run several changes as one unit: all are saved, or none (when work() throws).
export const inTransaction = (db, work) => {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
};
