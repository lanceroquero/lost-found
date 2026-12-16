import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers/server.js';
import { createStore } from '../server/store.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.close(); });

const api = async (method, url, body) => {
  const raw = typeof body === 'string';
  const response = await fetch(app.base + url, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined || raw ? body : JSON.stringify(body)
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
};

const goodReport = { item_type: 'lost', item_name: 'Blue notebook', category: 'Books and school supplies', location: 'Oval', date_lost_found: '2026-12-10', description: 'Blue spiral notebook with a sticker on the cover', color: 'Blue' };

test('GET /api/reports lists everything, newest first', async () => {
  const { status, body } = await api('GET', '/api/reports');
  assert.equal(status, 200);
  assert.equal(body.total, 10);
  assert.equal(body.reports.length, 10);
  assert.equal(body.reports[0].date_lost_found, '2026-12-14');
});

test('GET /api/reports filters by keyword, type, category, location and dates', async () => {
  assert.equal((await api('GET', '/api/reports?q=charger')).body.reports.length, 1);
  assert.equal((await api('GET', '/api/reports?item_type=found')).body.reports.length, 6);
  assert.equal((await api('GET', '/api/reports?category=Keys')).body.reports.length, 1);
  assert.equal((await api('GET', '/api/reports?location=Gymnasium')).body.reports.length, 1);
  assert.equal((await api('GET', '/api/reports?from=2026-12-12&to=2026-12-14')).body.reports.length, 4);
  assert.equal((await api('GET', '/api/reports?q=a&q=b')).status, 200); // repeated params do not crash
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
  const lost = await api('GET', '/api/reports/8/matches');
  assert.equal(lost.body.matches[0].score, 100);
  assert.deepEqual((await api('GET', '/api/reports/2/matches')).body.matches, []);
  assert.equal((await api('GET', '/api/reports/999/matches')).status, 404);
});

test('POST /api/reports creates (201 + Location) and rejects invalid data (400)', async () => {
  const created = await api('POST', '/api/reports', goodReport);
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'Reported');
  assert.match(created.headers.get('location'), /^\/api\/reports\/\d+$/);
  assert.equal((await api('GET', created.headers.get('location'))).status, 200);

  const bad = async (changes, pattern) => {
    const r = await api('POST', '/api/reports', { ...goodReport, ...changes });
    assert.equal(r.status, 400, JSON.stringify(changes));
    assert.match(r.body.error, pattern);
  };
  await bad({ item_name: 'ab' }, /at least 3/);
  await bad({ date_lost_found: '2099-01-01' }, /future/);
  await bad({ category: 'Spaceships' }, /valid category/);
  await bad({ location: 'The Moon' }, /valid location/);
  await bad({ item_type: 'misplaced' }, /lost or found/);
  await bad({ reward_amount: '-5' }, /negative/);
  assert.equal((await api('POST', '/api/reports', {})).status, 400);
});

test('POST with a malformed JSON body returns 400', async () => {
  const r = await api('POST', '/api/reports', '{"item_name": ');
  assert.equal(r.status, 400);
  assert.match(r.body.error, /not valid JSON/);
});

test('PATCH /api/reports/:id updates allowed fields and rejects the rest', async () => {
  const { body: created } = await api('POST', '/api/reports', goodReport);
  const url = `/api/reports/${created.report_id}`;
  const ok = await api('PATCH', url, { color: 'Navy', reward_amount: 75 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.color, 'Navy');
  assert.equal(ok.body.reward_amount, 75);
  assert.equal(ok.body.item_name, 'Blue notebook');

  assert.equal((await api('PATCH', url, { status: 'Claimed' })).status, 400);
  assert.equal((await api('PATCH', url, { report_id: 1 })).status, 400);
  assert.equal((await api('PATCH', url, {})).status, 400);
  assert.equal((await api('PATCH', url, { item_name: 'x' })).status, 400);
  assert.equal((await api('PATCH', '/api/reports/999', { color: 'Red' })).status, 404);
});

test('DELETE /api/reports/:id returns 204, then 404', async () => {
  const { body: created } = await api('POST', '/api/reports', goodReport);
  const url = `/api/reports/${created.report_id}`;
  assert.equal((await api('DELETE', url)).status, 204);
  assert.equal((await api('GET', url)).status, 404);
  assert.equal((await api('DELETE', url)).status, 404);
});

test('POST /api/reports/:id/claims creates a pending claim and blocks duplicates', async () => {
  const proof = { proof_description: 'A folded receipt and a small photo inside' };
  const ok = await api('POST', '/api/reports/9/claims', proof);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.claim_status, 'Pending');
  assert.equal((await api('GET', '/api/reports/9')).body.status, 'Claim Pending');
  assert.equal((await api('POST', '/api/reports/9/claims', proof)).status, 409);
  assert.equal((await api('POST', '/api/reports/10/claims', { proof_description: 'short' })).status, 400);
  assert.equal((await api('POST', '/api/reports/8/claims', proof)).status, 400); // lost items cannot be claimed
  assert.equal((await api('POST', '/api/reports/999/claims', proof)).status, 404);
});

test('unknown routes return a JSON 404', async () => {
  const r = await api('GET', '/api/nothing-here');
  assert.equal(r.status, 404);
  assert.match(r.body.error, /Not found/);
});

test('the front end is served, but server code is not', async () => {
  assert.equal((await fetch(`${app.base}/`)).status, 200);
  assert.equal((await fetch(`${app.base}/src/js/logic.js`)).status, 200);
  assert.equal((await fetch(`${app.base}/server/store.js`)).status, 404);
  assert.equal((await fetch(`${app.base}/package.json`)).status, 404);
});

test('data survives a restart (a new store reads the same file)', async () => {
  const { body } = await api('POST', '/api/reports', { ...goodReport, item_name: 'Persisted item' });
  const reopened = createStore(app.dataFile);
  assert.equal((await reopened.findReport(body.report_id)).item_name, 'Persisted item');
});
