import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as model from '../src/js/model.js';
import { ValidationError } from '../src/js/logic.js';

const newReport = { item_type: 'lost', item_name: 'Black earbuds', category: 'Electronics', location: 'Registrar office', date_lost_found: '2026-12-14', description: 'Black earbuds with a scratched case lid', color: 'Black' };

test('loadItems fills state, setFilters narrows the results', () => {
  model.loadItems();
  assert.equal(model.state.items.length, 10);
  model.setFilters({ item_type: 'found' });
  assert.equal(model.state.search.shown.length, 6);
  assert.equal(model.state.search.total, 10);
});

test('loadItem finds matches for lost reports only', () => {
  model.loadItems();
  assert.equal(model.loadItem(8).item_name, 'Wireless earbuds');
  assert.equal(model.state.matches[0].score, 100);
  model.loadItem(2);
  assert.deepEqual(model.state.matches, []);
  assert.equal(model.loadItem(999), null);
});

test('addReport validates, stores, and scores matches', () => {
  model.loadItems();
  const item = model.addReport(newReport, '2026-12-15');
  assert.equal(item.id, 11);
  assert.equal(item.status, 'Reported');
  assert.equal(model.state.items.length, 11);
  assert.ok(model.state.matches.length >= 1);
  assert.throws(() => model.addReport({ ...newReport, item_name: '' }, '2026-12-15'), ValidationError);
  assert.equal(model.state.items.length, 11);
});

test('submitClaim sets Claim Pending, and rejects short proof', () => {
  model.loadItems();
  model.loadItem(2);
  assert.throws(() => model.submitClaim('short'), ValidationError);
  assert.equal(model.state.current.status, 'Reported');
  model.submitClaim('A folded receipt and a small photo inside');
  assert.equal(model.state.current.status, 'Claim Pending');
  assert.equal(model.state.claim.submitted, true);
});
