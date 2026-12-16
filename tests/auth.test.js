import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { startTestServer, makeApi, JWT_SECRET } from './helpers/server.js';

let app, api;
before(async () => {
  app = await startTestServer();
  api = makeApi(app.base);
});
after(async () => { await app.close(); });

const newUser = { full_name: 'New Student', email: 'new.student@dorsu.test', password: 'Secret12345', confirm: 'Secret12345' };

test('register creates an account, returns a token, and never returns the hash', async () => {
  const r = await api('POST', '/api/auth/register', newUser);
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'user');
  assert.ok(r.body.token);
  assert.equal(JSON.stringify(r.body).includes('password'), false);
});

test('the password is stored as a bcrypt hash, not as text', () => {
  const row = app.db.prepare('SELECT password_hash FROM users WHERE email = ?').get(newUser.email);
  assert.match(row.password_hash, /^\$2[aby]\$\d\d\$/);
  assert.notEqual(row.password_hash, newUser.password);
});

test('register rejects duplicates (409, any letter case) and weak or mismatched passwords (400)', async () => {
  assert.equal((await api('POST', '/api/auth/register', newUser)).status, 409);
  assert.equal((await api('POST', '/api/auth/register', { ...newUser, email: 'NEW.Student@dorsu.test' })).status, 409);
  assert.equal((await api('POST', '/api/auth/register', { ...newUser, email: 'a@b.co', password: 'short1', confirm: 'short1' })).status, 400);
  assert.equal((await api('POST', '/api/auth/register', { ...newUser, email: 'a@b.co', password: 'nodigitshere', confirm: 'nodigitshere' })).status, 400);
  assert.equal((await api('POST', '/api/auth/register', { ...newUser, email: 'a@b.co', confirm: 'Different12345' })).status, 400);
  assert.equal((await api('POST', '/api/auth/register', { ...newUser, email: 'not-an-email' })).status, 400);
  assert.equal((await api('POST', '/api/auth/register', { ...newUser, role: 'admin', email: 'sneaky@dorsu.test' })).body.user.role, 'user'); // role cannot be chosen
});

test('login works, and a wrong password and an unknown email look identical', async () => {
  const ok = await api('POST', '/api/auth/login', { email: newUser.email, password: newUser.password });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
  const wrong = await api('POST', '/api/auth/login', { email: newUser.email, password: 'Wrong12345' });
  const unknown = await api('POST', '/api/auth/login', { email: 'nobody@dorsu.test', password: 'Wrong12345' });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.error, unknown.body.error);
  assert.equal((await api('POST', '/api/auth/login', {})).status, 400);
});

test('the token works on /me, and bad tokens are refused with 401', async () => {
  const { body } = await api('POST', '/api/auth/login', { email: newUser.email, password: newUser.password });
  const me = await api('GET', '/api/auth/me', undefined, body.token);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, newUser.email);
  assert.equal((await api('GET', '/api/auth/me')).status, 401);
  assert.equal((await api('GET', '/api/auth/me', undefined, 'not.a.token')).status, 401);
  assert.equal((await api('GET', '/api/auth/me', undefined, body.token.slice(0, -2) + 'xx')).status, 401); // tampered signature
  assert.equal((await api('GET', '/api/auth/me', undefined, jwt.sign({ sub: '1' }, 'some-other-secret'))).status, 401); // signed with the wrong secret
});

test('an expired token is refused', async () => {
  const expired = jwt.sign({ sub: '2' }, JWT_SECRET, { expiresIn: -10 });
  const r = await api('GET', '/api/auth/me', undefined, expired);
  assert.equal(r.status, 401);
  assert.match(r.body.error, /expired/);
});

test('a token cannot be forged by claiming the admin role in the payload', async () => {
  const forged = jwt.sign({ sub: '2', role: 'admin' }, 'guessed-secret', { expiresIn: '15m' });
  assert.equal((await api('GET', '/api/admin/users', undefined, forged)).status, 401);
});

test('every authenticated response carries a renewed token (15 minutes since the last request)', async () => {
  const { body } = await api('POST', '/api/auth/login', { email: newUser.email, password: newUser.password });
  const r = await api('GET', '/api/auth/me', undefined, body.token);
  const renewed = jwt.verify(r.headers.get('x-renewed-token'), JWT_SECRET);
  assert.ok(renewed.exp - renewed.iat === 900);
});
