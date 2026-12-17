import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { openDatabase } from './db.js';
import { seedDatabase } from './seed.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const db = openDatabase(path.resolve(root, config.databaseUrl));
if (db.prepare('SELECT COUNT(*) AS count FROM users').get().count === 0) {
  if (config.autoSeed) {
    const { users, reports } = seedDatabase(db, { rounds: config.bcryptRounds, passwords: config.seedPasswords });
    console.log(`The database was empty, so it was seeded with ${users} users and ${reports} reports.`);
  } else {
    console.log('The database is empty. Run "npm run seed" to add sample accounts and reports.');
  }
}

createApp({ db, ...config }).listen(config.port, () => {
  console.log(`DOrSU Lost & Found running at http://localhost:${config.port}`);
});
