// Ownership (403) and administrator rules.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, makeApi, loginAs } from './helpers/server.js';

let app, api, admin, s1, s2;
before(async () => {
  app = await startTestServer();
  api = makeApi(app.base);
  admin = await loginAs(api, 'admin@dorsu.test', 'Admin12345');
  s1 = await loginAs(api, 'student1@dorsu.test', 'Student12345');
  s2 = await loginAs(api, 'student2@dorsu.test', 'Student12345');
});
after(async () => { await app.close(); });

const report = { item_type: 'lost', item_name: 'Green umbrella', category: 'Umbrellas', location: 'Oval', date_lost_found: '2026-12-10', description: 'Green umbrella with a bent rib near the tip' };

test('user B cannot edit or delete user A\'s report (403), and nothing changes', async () => {
  const { body: mine } = await api('POST', '/api/reports', report, s1);
  const url = `/api/reports/${mine.report_id}`;
  assert.equal((await api('PATCH', url, { color: 'Red' }, s2)).status, 403);
  assert.equal((await api('DELETE', url, undefined, s2)).status, 403);
  assert.equal((await api('GET', url)).body.color, '');
  assert.equal((await api('PATCH', url, { color: 'Green' }, s1)).status, 200); // the owner still can
});

test('even an administrator cannot edit or delete someone else\'s report content', async () => {
  const { body: mine } = await api('POST', '/api/reports', report, s1);
  assert.equal((await api('PATCH', `/api/reports/${mine.report_id}`, { color: 'Red' }, admin)).status, 403);
  assert.equal((await api('DELETE', `/api/reports/${mine.report_id}`, undefined, admin)).status, 403);
});

test('a report with a claim can no longer be edited or cancelled (409)', async () => {
  const { body: found } = await api('POST', '/api/reports', { ...report, item_type: 'found', item_name: 'Green umbrella found' }, s1);
  await api('POST', `/api/reports/${found.report_id}/claims`, { proof_description: 'It has a bent rib near the tip and a torn strap' }, s2);
  assert.equal((await api('PATCH', `/api/reports/${found.report_id}`, { color: 'Red' }, s1)).status, 409);
  assert.equal((await api('DELETE', `/api/reports/${found.report_id}`, undefined, s1)).status, 409);
});

test('"me" endpoints return only the caller\'s own data', async () => {
  const mine = (await api('GET', '/api/me/reports', undefined, s1)).body.reports;
  assert.ok(mine.length >= 5);
  assert.ok(mine.every((r) => r.user_id === 2));
  const claims = (await api('GET', '/api/me/claims', undefined, s2)).body.claims;
  assert.ok(claims.every((c) => c.claimant_user_id === 3));
  assert.equal((await api('GET', '/api/me/reports')).status, 401);
  const notes = (await api('GET', '/api/me/notifications', undefined, s1)).body.notifications;
  assert.ok(notes.some((n) => n.lost_report_id === 8 && n.found_report_id === 9 && n.match_score === 100));
  assert.ok(notes.every((n) => n.lost_report_id !== 6)); // report 6 belongs to student2
});

test('admin routes: 401 without a token, 403 for a normal user, 200 for an admin', async () => {
  for (const url of ['/api/admin/claims', '/api/admin/users', '/api/admin/logs', '/api/admin/summary', '/api/admin/matches']) {
    assert.equal((await api('GET', url)).status, 401, url);
    assert.equal((await api('GET', url, undefined, s1)).status, 403, url);
    assert.equal((await api('GET', url, undefined, admin)).status, 200, url);
  }
  assert.equal((await api('PATCH', '/api/admin/claims/1', { claim_status: 'Approved' }, s1)).status, 403);
  assert.equal((await api('PATCH', '/api/admin/users/3', { account_status: 'suspended' }, s1)).status, 403);
});

test('admin approves a claim: the claim is decided and the item becomes Claimed', async () => {
  const list = (await api('GET', '/api/admin/claims?status=Pending', undefined, admin)).body.claims;
  const claim = list.find((c) => c.report_id === 3);
  assert.ok(claim.claimant_email && claim.item_name);
  const r = await api('PATCH', `/api/admin/claims/${claim.claim_id}`, { claim_status: 'Approved' }, admin);
  assert.equal(r.status, 200);
  assert.ok(r.body.decision_date);
  assert.equal((await api('GET', '/api/reports/3')).body.status, 'Claimed');
  assert.equal((await api('PATCH', `/api/admin/claims/${claim.claim_id}`, { claim_status: 'Rejected' }, admin)).status, 409); // already decided
});

test('admin rejecting a claim returns the item to Reported; Pending Info keeps it pending', async () => {
  const proof = { proof_description: 'Initials on the back and a cracked corner' };
  await api('POST', '/api/reports/5/claims', proof, s2);
  const open = (await api('GET', '/api/admin/claims', undefined, admin)).body.claims.find((c) => c.report_id === 5);
  assert.equal((await api('PATCH', `/api/admin/claims/${open.claim_id}`, { claim_status: 'Pending Info' }, admin)).status, 200);
  assert.equal((await api('GET', '/api/reports/5')).body.status, 'Claim Pending');
  assert.equal((await api('POST', '/api/reports/5/claims', proof, s1)).status, 403); // own item
  await api('PATCH', `/api/admin/claims/${open.claim_id}`, { claim_status: 'Rejected' }, admin);
  assert.equal((await api('GET', '/api/reports/5')).body.status, 'Reported');
  assert.equal((await api('PATCH', `/api/admin/claims/${open.claim_id}`, { claim_status: 'Maybe' }, admin)).status, 400); // bad value is refused before anything else
});

test('admin claim decisions reject unknown values and unknown claims', async () => {
  assert.equal((await api('PATCH', '/api/admin/claims/9999', { claim_status: 'Approved' }, admin)).status, 404);
  assert.equal((await api('PATCH', '/api/admin/claims/abc', { claim_status: 'Approved' }, admin)).status, 400);
  assert.equal((await api('GET', '/api/admin/claims?status=Maybe', undefined, admin)).status, 400);
});

test('admin can archive an item; bad statuses are refused', async () => {
  assert.equal((await api('PATCH', '/api/admin/reports/7/status', { status: 'Archived' }, admin)).body.status, 'Archived');
  assert.equal((await api('PATCH', '/api/admin/reports/7/status', { status: 'Lost forever' }, admin)).status, 400);
  assert.equal((await api('PATCH', '/api/admin/reports/999/status', { status: 'Archived' }, admin)).status, 404);
});

test('suspending a user blocks login and existing tokens at once; reactivating restores access', async () => {
  const { body: made } = await api('POST', '/api/auth/register', { full_name: 'Temp User', email: 'temp@dorsu.test', password: 'Temp123456', confirm: 'Temp123456' });
  const id = made.user.user_id;
  assert.equal((await api('PATCH', `/api/admin/users/${id}`, { account_status: 'suspended' }, admin)).body.account_status, 'suspended');
  assert.equal((await api('GET', '/api/auth/me', undefined, made.token)).status, 403);
  assert.equal((await api('POST', '/api/auth/login', { email: 'temp@dorsu.test', password: 'Temp123456' })).status, 403);
  await api('PATCH', `/api/admin/users/${id}`, { account_status: 'active' }, admin);
  assert.equal((await api('POST', '/api/auth/login', { email: 'temp@dorsu.test', password: 'Temp123456' })).status, 200);
  assert.equal((await api('PATCH', '/api/admin/users/2', { account_status: 'banned' }, admin)).status, 400);
  assert.equal((await api('PATCH', '/api/admin/users/1', { account_status: 'suspended' }, admin)).status, 400); // not yourself
  assert.equal((await api('PATCH', '/api/admin/users/999', { account_status: 'suspended' }, admin)).status, 404);
});

test('the user list never includes password hashes; logs and summary report activity', async () => {
  const users = (await api('GET', '/api/admin/users', undefined, admin)).body.users;
  assert.ok(users.length >= 3);
  assert.equal(JSON.stringify(users).includes('password'), false);
  const logs = (await api('GET', '/api/admin/logs', undefined, admin)).body.logs;
  assert.ok(logs.some((l) => /approved claim/.test(l.action)));
  const summary = (await api('GET', '/api/admin/summary', undefined, admin)).body;
  assert.equal(summary.period_days, 7);
  assert.ok(summary.items_by_status.Claimed >= 1);
  assert.ok(summary.matches >= 2);
});
