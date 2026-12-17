import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../server/config.js';
import { openDatabase } from '../server/db.js';
import { seedDatabase } from '../server/seed.js';
import { createRepository } from '../server/repository.js';
import bcrypt from 'bcryptjs';

const good = { JWT_SECRET: 'a-long-enough-secret-value-123' };

test('loadConfig refuses a missing, default, or short JWT secret', () => {
  assert.throws(() => loadConfig({}), /JWT_SECRET/);
  assert.throws(() => loadConfig({ JWT_SECRET: 'change-me' }), /JWT_SECRET/);
  assert.throws(() => loadConfig({ JWT_SECRET: 'short' }), /JWT_SECRET/);
  assert.equal(loadConfig(good).jwtExpiresIn, '15m');
});

test('a public deployment cannot auto-seed with the sample passwords', () => {
  const prod = { ...good, NODE_ENV: 'production', AUTO_SEED: 'true' };
  assert.throws(() => loadConfig(prod), /ADMIN_PASSWORD and STUDENT_PASSWORD/);
  assert.throws(() => loadConfig({ ...prod, ADMIN_PASSWORD: 'Admin12345', STUDENT_PASSWORD: 'Student12345' }), /ADMIN_PASSWORD/);
  assert.throws(() => loadConfig({ ...prod, ADMIN_PASSWORD: 'short1', STUDENT_PASSWORD: 'another-long-one-9' }), /ADMIN_PASSWORD/);
  const ok = loadConfig({ ...prod, ADMIN_PASSWORD: 'my-own-admin-pass-77', STUDENT_PASSWORD: 'my-own-student-pass-77' });
  assert.equal(ok.autoSeed, true);
  assert.equal(loadConfig(good).autoSeed, false); // local development: no restrictions
});

test('seeding with your own passwords replaces the sample ones', () => {
  const db = openDatabase(':memory:');
  seedDatabase(db, { rounds: 4, passwords: { admin: 'my-own-admin-pass-77', student: 'my-own-student-pass-77' } });
  const repo = createRepository(db);
  const admin = repo.findUserByEmail('admin@dorsu.test');
  assert.equal(bcrypt.compareSync('my-own-admin-pass-77', admin.password_hash), true);
  assert.equal(bcrypt.compareSync('Admin12345', admin.password_hash), false);
  assert.equal(bcrypt.compareSync('my-own-student-pass-77', repo.findUserByEmail('student1@dorsu.test').password_hash), true);
  db.close();
});
