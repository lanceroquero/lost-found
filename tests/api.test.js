import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, makeApi, loginAs } from './helpers/server.js';
import { openDatabase } from '../server/db.js';

let app, api, s1, s2;
before(async () => {
  app = await startTestServer();
  api = makeApi(app.base);
  s1 = await loginAs(api, 'student1@dorsu.test', 'Student12345');
  s2 = await loginAs(api, 'student2@dorsu.test', 'Student12345');
});
after(async () => { await app.close(); });

const goodReport = { item_type: 'lost', item_name: 'Blue notebook', category: 'Books and school supplies', location: 'Oval', date_lost_found: '2026-12-10', description: 'Blue spiral notebook with a sticker on the cover', color: 'Blue' };

test('GET /api/reports lists everything, newest first, without logging in', async () => {
  const { status, body } = await api('GET', '/api/reports');
  assert.equal(status, 200);
  assert.equal(body.total, 10);
  assert.equal(body.reports[0].date_lost_found, '2026-12-14');
});

test('GET /api/reports filters by keyword, type, category, location and dates', async () => {
  assert.equal((await api('GET', '/api/reports?q=charger')).body.reports.length, 1);
  assert.equal((await api('GET', '/api/reports?item_type=found')).body.reports.length, 6);
  assert.equal((await api('GET', '/api/reports?category=Keys')).body.reports.length, 1);
  assert.equal((await api('GET', '/api/reports?location=Gymnasium')).body.reports.length, 1);
  assert.equal((await api('GET', '/api/reports?from=2026-12-12&to=2026-12-14')).body.reports.length, 4);
  assert.equal((await api('GET', '/api/reports?q=a&q=b')).status, 200);
});

test('search treats SQL-looking input as plain text', async () => {
  const r = await api('GET', "/api/reports?q=' OR 1=1 --");
  assert.equal(r.status, 200);
  assert.equal(r.body.reports.length, 0);
  assert.equal((await api('GET', '/api/reports')).body.total, 10); // nothing was damaged
});

test('GET /api/reports rejects bad filters with 400', async () => {
  assert.equal((await api('GET', '/api/reports?item_type=misplaced')).status, 400);
  assert.equal((await api('GET', '/api/reports?from=yesterday')).status, 400);
  assert.equal((await api('GET', '/api/reports?from=2026-12-14&to=2026-12-01')).status, 400);
});

test('GET /api/reports/:id returns 200, 404 or 400', async () => {
  assert.equal((await api('GET', '/api/reports/8')).body.item_name, 'Wireless earbuds');
  assert.equal((await api('GET', '/api/reports/999')).status, 404);
  assert.equal((await api('GET', '/api/reports/abc')).status, 400);
});

test('GET /api/reports/:id/matches scores lost reports and returns none for found ones', async () => {
  assert.equal((await api('GET', '/api/reports/8/matches')).body.matches[0].score, 100);
  assert.deepEqual((await api('GET', '/api/reports/2/matches')).body.matches, []);
  assert.equal((await api('GET', '/api/reports/999/matches')).status, 404);
});

test('POST /api/reports needs a login, then creates (201 + Location) and rejects invalid data (400)', async () => {
  assert.equal((await api('POST', '/api/reports', goodReport)).status, 401);

  const created = await api('POST', '/api/reports', goodReport, s1);
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'Reported');
  assert.equal(created.body.user_id, 2); // the owner comes from the token, not from the request body
  assert.match(created.headers.get('location'), /^\/api\/reports\/\d+$/);

  const forged = await api('POST', '/api/reports', { ...goodReport, user_id: 3 }, s1);
  assert.equal(forged.body.user_id, 2);

  const bad = async (changes, pattern) => {
    const r = await api('POST', '/api/reports', { ...goodReport, ...changes }, s1);
    assert.equal(r.status, 400, JSON.stringify(changes));
    assert.match(r.body.error, pattern);
  };
  await bad({ item_name: 'ab' }, /at least 3/);
  await bad({ date_lost_found: '2099-01-01' }, /future/);
  await bad({ category: 'Spaceships' }, /valid category/);
  await bad({ location: 'The Moon' }, /valid location/);
  await bad({ item_type: 'misplaced' }, /lost or found/);
  await bad({ reward_amount: '-5' }, /negative/);
  assert.equal((await api('POST', '/api/reports', {}, s1)).status, 400);
});

test('POST with a malformed JSON body returns 400', async () => {
  const r = await api('POST', '/api/reports', '{"item_name": ', s1);
  assert.equal(r.status, 400);
  assert.match(r.body.error, /not valid JSON/);
});

test('a new lost report finds its match and notifies its owner', async () => {
  const { body } = await api('POST', '/api/reports', { ...goodReport, item_name: 'Black earbuds', category: 'Electronics', location: 'Registrar office', color: 'Black', date_lost_found: '2026-12-14' }, s2);
  const notes = (await api('GET', '/api/me/notifications', undefined, s2)).body.notifications;
  assert.ok(notes.some((n) => n.lost_report_id === body.report_id && n.found_report_id === 9));
});

test('PATCH updates allowed fields and rejects the rest', async () => {
  const { body: created } = await api('POST', '/api/reports', goodReport, s1);
  const url = `/api/reports/${created.report_id}`;
  const ok = await api('PATCH', url, { color: 'Navy', reward_amount: 75 }, s1);
  assert.equal(ok.status, 200);
  assert.equal(ok.body.color, 'Navy');
  assert.equal(ok.body.reward_amount, 75);
  assert.equal((await api('PATCH', url, { status: 'Claimed' }, s1)).status, 400);
  assert.equal((await api('PATCH', url, { user_id: 3 }, s1)).status, 400);
  assert.equal((await api('PATCH', url, {}, s1)).status, 400);
  assert.equal((await api('PATCH', url, { item_name: 'x' }, s1)).status, 400);
  assert.equal((await api('PATCH', '/api/reports/999', { color: 'Red' }, s1)).status, 404);
  assert.equal((await api('PATCH', url, { color: 'Red' })).status, 401);
});

test('DELETE returns 204, then 404', async () => {
  const { body: created } = await api('POST', '/api/reports', goodReport, s1);
  const url = `/api/reports/${created.report_id}`;
  assert.equal((await api('DELETE', url)).status, 401);
  assert.equal((await api('DELETE', url, undefined, s1)).status, 204);
  assert.equal((await api('GET', url)).status, 404);
  assert.equal((await api('DELETE', url, undefined, s1)).status, 404);
});

test('claims: created Pending, one open claim per item, and several rejections', async () => {
  const proof = { proof_description: 'A folded receipt and a small photo inside' };
  assert.equal((await api('POST', '/api/reports/2/claims', proof)).status, 401);
  const ok = await api('POST', '/api/reports/2/claims', proof, s1);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.claim_status, 'Pending');
  assert.equal(ok.body.claimant_user_id, 2);
  assert.equal((await api('GET', '/api/reports/2')).body.status, 'Claim Pending');
  assert.equal((await api('POST', '/api/reports/2/claims', proof, s1)).status, 409); // already open
  assert.equal((await api('POST', '/api/reports/5/claims', { proof_description: 'short' }, s2)).status, 400);
  assert.equal((await api('POST', '/api/reports/8/claims', proof, s2)).status, 400); // lost items cannot be claimed
  assert.equal((await api('POST', '/api/reports/9/claims', proof, s2)).status, 403); // your own item
  assert.equal((await api('POST', '/api/reports/999/claims', proof, s2)).status, 404);
});

test('unknown routes return a JSON 404', async () => {
  const r = await api('GET', '/api/nothing-here');
  assert.equal(r.status, 404);
  assert.match(r.body.error, /Not found/);
});

test('the front end is served, but server code, secrets and the database are not', async () => {
  for (const [url, status] of [['/', 200], ['/src/js/logic.js', 200], ['/server/db.js', 404], ['/package.json', 404], ['/.env', 404], ['/data/lostfound.db', 404]]) {
    assert.equal((await fetch(app.base + url)).status, status, url);
  }
});

test('data survives a restart: a new connection to the same file sees it', async () => {
  const { body } = await api('POST', '/api/reports', { ...goodReport, item_name: 'Persisted item' }, s1);
  const reopened = openDatabase(app.dbFile);
  assert.equal(reopened.prepare('SELECT item_name FROM item_reports WHERE report_id = ?').get(body.report_id).item_name, 'Persisted item');
  reopened.close();
});

test('GET /healthz answers 200 for the hosting platform', async () => {
  const r = await api('GET', '/healthz');
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
});
