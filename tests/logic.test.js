import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ValidationError, validateReport, validateClaim, computeMatchScore, isMatch, findMatches,
  isArchiveEligible, formatReward, formatDate, daysBetween
} from '../src/js/logic.js';

const TODAY = '2026-12-15';
const form = { item_type: 'lost', item_name: 'Black umbrella', category: 'Umbrellas', location: 'Oval', date_lost_found: '2026-12-10', description: 'Long black umbrella with a blue tag' };
const lost = { type: 'lost', category: 'Electronics', color: 'Black', location: 'Registrar office', date: '2026-12-14' };
const found = { type: 'found', category: 'Electronics', color: 'black', location: 'Registrar office', date: '2026-12-14' };

test('validateReport returns a cleaned report', () => {
  const report = validateReport({ ...form, item_name: '  Black umbrella ', reward_amount: '100' }, TODAY);
  assert.equal(report.name, 'Black umbrella');
  assert.equal(report.reward, 100);
});

test('validateReport throws a ValidationError naming the field', () => {
  assert.throws(() => validateReport({ ...form, item_name: 'ab' }, TODAY), (e) => e instanceof ValidationError && e.field === 'item_name');
  assert.throws(() => validateReport({ ...form, date_lost_found: '2026-12-16' }, TODAY), /future/);
  assert.throws(() => validateReport({ ...form, date_lost_found: '2026-02-31' }, TODAY), /valid date/);
  assert.throws(() => validateReport({ ...form, item_type: 'misplaced' }, TODAY), /lost or found/);
  assert.throws(() => validateReport({ ...form, reward_amount: '-5' }, TODAY), /negative/);
  assert.throws(() => validateReport(null, TODAY), ValidationError);
});

test('found reports ignore the reward', () => {
  assert.equal(validateReport({ ...form, item_type: 'found', reward_amount: '50' }, TODAY).reward, null);
});

test('validateClaim needs at least 20 characters', () => {
  assert.throws(() => validateClaim('too short'), ValidationError);
  assert.equal(validateClaim('  a folded receipt and a small photo  '), 'a folded receipt and a small photo');
});

test('computeMatchScore: perfect and partial matches', () => {
  assert.equal(computeMatchScore(lost, found), 100);
  const partial = { ...found, location: 'New Library', date: '2026-12-16' }; // category 35 + color 20 + 2 days 15
  assert.equal(computeMatchScore(lost, partial), 70);
  assert.equal(computeMatchScore(lost, { ...found, date: '2026-12-01' }), 80); // found before lost: no date points
});

test('computeMatchScore rejects wrong report types', () => {
  assert.throws(() => computeMatchScore(found, found), ValidationError);
  assert.throws(() => computeMatchScore(lost, null), ValidationError);
});

test('isMatch uses the 60 threshold', () => {
  assert.equal(isMatch(60), true);
  assert.equal(isMatch(59), false);
  assert.throws(() => isMatch('high'), ValidationError);
});

test('findMatches returns best matches first and skips lost reports', () => {
  const weak = { ...found, category: 'Bags', color: 'Red', location: 'Oval', date: '2026-12-30' };
  const result = findMatches(lost, [weak, { ...found, date: '2026-12-20' }, found, lost]);
  assert.deepEqual(result.map((m) => m.score), [100, 90]);
});

test('isArchiveEligible after 90 days unclaimed', () => {
  assert.equal(isArchiveEligible({ status: 'Reported', date: '2026-09-16' }, TODAY), true);
  assert.equal(isArchiveEligible({ status: 'Reported', date: '2026-09-17' }, TODAY), false);
  assert.equal(isArchiveEligible({ status: 'Claimed', date: '2026-01-01' }, TODAY), false);
});

test('formatReward and formatDate use Intl', () => {
  assert.equal(formatReward(500), '₱500.00');
  assert.throws(() => formatReward(-1), ValidationError);
  assert.throws(() => formatReward('lots'), ValidationError);
  assert.equal(formatDate('2026-12-10'), 'December 10, 2026');
  assert.throws(() => formatDate('10/12/2026'), ValidationError);
  assert.equal(daysBetween('2026-12-01', '2026-12-15'), 14);
});
