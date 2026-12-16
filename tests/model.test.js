// Tests the front-end model against the real Express app and a seeded SQLite database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers/server.js';
import { ValidationError } from '../src/js/logic.js';
import { loadSession } from '../src/js/auth-store.js';

let app;
let model;
before(async () => {
  app = await startTestServer();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, options) => realFetch(app.base + url, options); // the model uses relative URLs
  model = await import('../src/js/model.js');
});
after(async () => { await app.close(); });

const newReport = { item_type: 'lost', item_name: 'Black earbuds', category: 'Electronics', location: 'Registrar office', date_lost_found: '2026-12-14', description: 'Black earbuds with a scratched case lid', color: 'Black' };

test('without a login, browsing works but writing is refused with 401', async () => {
  assert.equal(await model.searchReports({ item_type: 'found' }), true);
  assert.equal(model.state.search.shown.length, 6);
  assert.equal(model.state.search.total, 10);
  await assert.rejects(() => model.addReport(newReport, '2026-12-15'), (e) => e.status === 401);
});

test('login: wrong password shows the server message, and the right one starts a session', async () => {
  await assert.rejects(() => model.login({ email: 'student1@dorsu.test', password: 'Wrong12345' }), /Incorrect email or password/);
  await assert.rejects(() => model.login({ email: 'nope', password: 'x' }), ValidationError);
  const user = await model.login({ email: 'student1@dorsu.test', password: 'Student12345' });
  assert.equal(user.role, 'user');
  assert.equal(model.state.user.email, 'student1@dorsu.test');
  assert.ok(loadSession().token);
  assert.equal(model.restoreSession().user_id, user.user_id);
});

test('searchReports ignores an answer that is out of date, and surfaces a bad filter', async () => {
  const slow = model.searchReports({ q: 'umbrella' });
  const fast = model.searchReports({ q: 'charger' });
  assert.deepEqual(await Promise.all([slow, fast]), [false, true]);
  assert.equal(model.state.search.filters.q, 'charger');
  await assert.rejects(() => model.searchReports({ from: 'yesterday' }), ValidationError);
});

test('loadItem returns matches for lost reports and null for missing ones', async () => {
  assert.equal((await model.loadItem(8)).item_name, 'Wireless earbuds');
  assert.equal(model.state.matches[0].score, 100);
  await model.loadItem(2);
  assert.deepEqual(model.state.matches, []);
  assert.equal(await model.loadItem(999), null);
  assert.equal(await model.loadItem('abc'), null);
});

test('addReport validates locally, posts with the token, and lists it under My reports', async () => {
  const item = await model.addReport(newReport, '2026-12-15');
  assert.equal(item.report_id, 11);
  assert.equal(item.user_id, model.state.user.user_id);
  await assert.rejects(() => model.addReport({ ...newReport, item_name: '' }, '2026-12-15'), ValidationError);
  await assert.rejects(() => model.addReport({ ...newReport, category: 'Spaceships' }, '2026-12-15'), /valid category/);
  await model.loadMyReports();
  assert.ok(model.state.my.reports.some((r) => r.report_id === 11));
});

test('cancelReport removes your own report; someone else\'s gives a 403 message', async () => {
  await model.cancelReport(11);
  assert.equal(model.state.my.reports.some((r) => r.report_id === 11), false);
  await assert.rejects(() => model.cancelReport(2), /only change your own/); // report 2 belongs to student2
});

test('submitClaim sends the claim, and a second open claim is refused', async () => {
  await model.loadItem(2);
  await assert.rejects(() => model.submitClaim('short'), ValidationError);
  await model.submitClaim('A folded receipt and a small photo inside');
  assert.equal(model.state.current.status, 'Claim Pending');
  assert.equal(model.state.claim.submitted, true);
  await assert.rejects(() => model.submitClaim('Another proof that is long enough'), /open claim/);
  await model.loadMyReports();
  assert.equal(model.state.my.claims[0].item_name, 'Student ID holder');
});

test('notifications list the matches for your lost reports', async () => {
  await model.loadNotifications();
  assert.ok(model.state.notifications.some((n) => n.lost_report_id === 8 && n.match_score === 100));
});

test('a normal user cannot load the admin data (403 message)', async () => {
  await assert.rejects(() => model.loadAdmin(), /Administrators only/);
});

test('logout clears the session, and register logs a new user in', async () => {
  model.logout();
  assert.equal(model.state.user, null);
  assert.equal(loadSession(), null);
  await assert.rejects(() => model.register({ full_name: 'X', email: 'x@dorsu.test', password: 'Secret12345', confirm: 'Secret12345' }), ValidationError);
  const user = await model.register({ full_name: 'New Student', email: 'new@dorsu.test', password: 'Secret12345', confirm: 'Secret12345' });
  assert.equal(user.role, 'user');
  assert.equal(model.state.user.full_name, 'New Student');
  await assert.rejects(() => model.register({ full_name: 'New Student', email: 'new@dorsu.test', password: 'Secret12345', confirm: 'Secret12345' }), /already exists/);
});

test('an administrator can load the admin data, decide a claim, and suspend a user', async () => {
  await model.login({ email: 'admin@dorsu.test', password: 'Admin12345' });
  await model.loadAdmin();
  const open = model.state.admin.claims.find((c) => c.report_id === 3);
  assert.equal(open.claim_status, 'Pending');
  await model.decideClaim(open.claim_id, 'Approved');
  assert.equal(model.state.admin.claims.find((c) => c.claim_id === open.claim_id).claim_status, 'Approved');
  const target = model.state.admin.users.find((u) => u.email === 'new@dorsu.test');
  await model.setAccountStatus(target.user_id, 'suspended');
  assert.equal(model.state.admin.users.find((u) => u.user_id === target.user_id).account_status, 'suspended');
  await assert.rejects(() => model.setAccountStatus(model.state.user.user_id, 'suspended'), /your own account/);
});
