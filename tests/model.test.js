// Tests the front-end model against the real Express app.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers/server.js';
import { ValidationError } from '../src/js/logic.js';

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

test('searchReports fills state from the API', async () => {
  assert.equal(await model.searchReports({ item_type: 'found' }), true);
  assert.equal(model.state.search.shown.length, 6);
  assert.equal(model.state.search.total, 10);
  await model.searchReports({ q: 'charger', item_type: '' });
  assert.equal(model.state.search.shown.length, 1);
});

test('searchReports ignores an answer that is out of date', async () => {
  const slow = model.searchReports({ q: 'umbrella' });
  const fast = model.searchReports({ q: 'charger' });
  assert.deepEqual(await Promise.all([slow, fast]), [false, true]);
  assert.equal(model.state.search.filters.q, 'charger');
});

test('searchReports surfaces a bad filter as ValidationError', async () => {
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

test('addReport validates locally, posts to the server, and finds matches', async () => {
  const item = await model.addReport(newReport, '2026-12-15');
  assert.equal(item.report_id, 11);
  assert.equal(item.status, 'Reported');
  assert.ok(model.state.matches.length >= 1);
  await assert.rejects(() => model.addReport({ ...newReport, item_name: '' }, '2026-12-15'), ValidationError);
  await model.searchReports({});
  assert.equal(model.state.search.total, 11);
});

test('addReport rejects a category that is not on the allowed list', async () => {
  await assert.rejects(() => model.addReport({ ...newReport, category: 'Spaceships' }, '2026-12-15'), /valid category/);
});

test('submitClaim sends the claim and marks the item Claim Pending', async () => {
  await model.loadItem(2);
  await assert.rejects(() => model.submitClaim('short'), ValidationError);
  await model.submitClaim('A folded receipt and a small photo inside');
  assert.equal(model.state.current.status, 'Claim Pending');
  assert.equal(model.state.claim.submitted, true);
  await assert.rejects(() => model.submitClaim('Another proof that is long enough'), /pending claim/);
});
