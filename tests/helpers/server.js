// Starts the real Express app on a random port with a seeded throwaway SQLite file.
import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../server/app.js';
import { openDatabase } from '../../server/db.js';
import { seedDatabase } from '../../server/seed.js';

export const JWT_SECRET = 'test-secret-that-is-long-enough';

export const startTestServer = async ({ seed = true, dbFile } = {}) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dorsu-'));
  const file = dbFile ?? path.join(dir, 'test.db');
  const db = openDatabase(file);
  if (seed) seedDatabase(db, { rounds: 4 });
  const server = createApp({ db, jwtSecret: JWT_SECRET, jwtExpiresIn: '15m', bcryptRounds: 4, log: false }).listen(0);
  await once(server, 'listening');
  return {
    base: `http://localhost:${server.address().port}`,
    db,
    dbFile: file,
    close: async () => {
      server.close();
      db.close();
      await rm(dir, { recursive: true, force: true });
    }
  };
};

// Small API client for tests: api('POST', '/api/reports', body, token)
export const makeApi = (base) => async (method, url, body, token) => {
  const raw = typeof body === 'string';
  const response = await fetch(base + url, {
    method,
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined || raw ? body : JSON.stringify(body)
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
};

export const loginAs = async (api, email, password) => (await api('POST', '/api/auth/login', { email, password })).body.token;
