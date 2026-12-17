// Fills the database with sample accounts and reports. Run with: npm run seed
// WARNING: this deletes everything already in the database first.
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { openDatabase, inTransaction } from './db.js';
import { createRepository } from './repository.js';
import { runMatching } from './matching.js';
import { items } from './sample-data.js';

// Sample accounts for local testing only. Never reuse these passwords anywhere real.
export const DEFAULT_PASSWORDS = { admin: 'Admin12345', student: 'Student12345' };
export const SEED_ACCOUNTS = [
  { key: 'admin', full_name: 'Admin User', email: 'admin@dorsu.test', password: 'Admin12345', role: 'admin' },
  { key: 'student1', full_name: 'Student One', email: 'student1@dorsu.test', password: 'Student12345', role: 'user' },
  { key: 'student2', full_name: 'Student Two', email: 'student2@dorsu.test', password: 'Student12345', role: 'user' }
];

// Who reported each sample item. Two lost/found pairs belong to different people so both get notified.
const OWNERS = { 1: 'student1', 2: 'student2', 3: 'student1', 4: 'student2', 5: 'student1', 6: 'student2', 7: 'student2', 8: 'student1', 9: 'student2', 10: 'student1' };

export const seedDatabase = (db, { rounds = 10, passwords = {} } = {}) => {
  const repo = createRepository(db);
  const chosen = { ...DEFAULT_PASSWORDS, ...Object.fromEntries(Object.entries(passwords).filter(([, value]) => value)) };
  inTransaction(db, () => {
    ['activity_logs', 'matches', 'claims', 'item_reports', 'users'].forEach((table) => db.exec(`DELETE FROM ${table}`));
    db.exec("DELETE FROM sqlite_sequence WHERE name IN ('activity_logs', 'matches', 'claims', 'item_reports', 'users')");

    const ids = {};
    SEED_ACCOUNTS.forEach(({ key, full_name, email, role }) => {
      const password = role === 'admin' ? chosen.admin : chosen.student;
      ids[key] = repo.createUser({ full_name, email, password_hash: bcrypt.hashSync(password, rounds), role }).user_id;
    });
    items.forEach((item) => {
      repo.insertReport({ ...item, user_id: ids[OWNERS[item.report_id]], report_date: item.date_lost_found, status: 'Reported' });
    });
    repo.allReports().forEach((report) => runMatching(repo, report));

    // One open claim so the admin screen has something to review.
    repo.insertClaim({ report_id: 3, claimant_user_id: ids.student2, proof_description: 'The cable has a small knot near the plug and a sticker on the brick.' });
    repo.updateReport(3, { status: 'Claim Pending' });
    repo.log(ids.admin, null, 'seeded the database');
  });
  return { users: SEED_ACCOUNTS.length, reports: items.length };
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const passwords = { admin: process.env.ADMIN_PASSWORD, student: process.env.STUDENT_PASSWORD };
  const db = openDatabase(path.resolve(root, process.env.DATABASE_URL || './data/lostfound.db'));
  const { users, reports } = seedDatabase(db, { passwords });
  console.log(`Seeded ${users} users and ${reports} reports.`);
  if (!passwords.admin && !passwords.student) {
    SEED_ACCOUNTS.forEach(({ email, role }) => console.log(`  ${role.padEnd(5)} ${email}  ${role === 'admin' ? DEFAULT_PASSWORDS.admin : DEFAULT_PASSWORDS.student}`));
  } else {
    console.log('Accounts use the passwords from ADMIN_PASSWORD and STUDENT_PASSWORD.');
  }
}
