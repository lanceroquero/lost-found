import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ValidationError, validateReport, validateClaim, computeMatchScore, isMatch, findMatches,
  isArchiveEligible, formatReward, formatDate, daysBetween
} from '../src/js/logic.js';

const TODAY = '2026-12-15';
const form = { item_type: 'lost', item_name: 'Black umbrella', category: 'Umbrellas', location: 'Oval', date_lost_found: '2026-12-10', description: 'Long black umbrella with a blue tag' };
const lost = { item_type: 'lost', category: 'Electronics', color: 'Black', location: 'Registrar office', date_lost_found: '2026-12-14' };
const found = { item_type: 'found', category: 'Electronics', color: 'black', location: 'Registrar office', date_lost_found: '2026-12-14' };

test('validateReport returns a cleaned report', () => {
  const report = validateReport({ ...form, item_name: '  Black umbrella ', reward_amount: '100' }, TODAY);
  assert.equal(report.item_name, 'Black umbrella');
  assert.equal(report.reward_amount, 100);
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
  assert.equal(validateReport({ ...form, item_type: 'found', reward_amount: '50' }, TODAY).reward_amount, null);
});

test('validateClaim needs at least 20 characters', () => {
  assert.throws(() => validateClaim('too short'), ValidationError);
  assert.equal(validateClaim('  a folded receipt and a small photo  '), 'a folded receipt and a small photo');
});

test('computeMatchScore: perfect and partial matches', () => {
  assert.equal(computeMatchScore(lost, found), 100);
  const partial = { ...found, location: 'New Library', date_lost_found: '2026-12-16' }; // category 35 + color 20 + 2 days 15
  assert.equal(computeMatchScore(lost, partial), 70);
  assert.equal(computeMatchScore(lost, { ...found, date_lost_found: '2026-12-01' }), 80); // found before lost: no date points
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
  const weak = { ...found, category: 'Bags', color: 'Red', location: 'Oval', date_lost_found: '2026-12-30' };
  const result = findMatches(lost, [weak, { ...found, date_lost_found: '2026-12-20' }, found, lost]);
  assert.deepEqual(result.map((m) => m.score), [100, 90]);
});

test('isArchiveEligible after 90 days unclaimed', () => {
  assert.equal(isArchiveEligible({ status: 'Reported', date_lost_found: '2026-09-16' }, TODAY), true);
  assert.equal(isArchiveEligible({ status: 'Reported', date_lost_found: '2026-09-17' }, TODAY), false);
  assert.equal(isArchiveEligible({ status: 'Claimed', date_lost_found: '2026-01-01' }, TODAY), false);
});

test('formatReward and formatDate use Intl', () => {
  assert.equal(formatReward(500), '₱500.00');
  assert.throws(() => formatReward(-1), ValidationError);
  assert.throws(() => formatReward('lots'), ValidationError);
  assert.equal(formatDate('2026-12-10'), 'December 10, 2026');
  assert.throws(() => formatDate('10/12/2026'), ValidationError);
  assert.equal(daysBetween('2026-12-01', '2026-12-15'), 14);
});

import { filterReports, validateLogin, validateRegistration, formatType } from '../src/js/logic.js';

test('filterReports combines keyword, type, category and location', () => {
  const rows = [
    { item_name: 'Black umbrella', description: 'wooden handle', color: 'Black', brand: '', item_type: 'lost', category: 'Umbrellas', location: 'Oval' },
    { item_name: 'Gray hoodie', description: 'zip', color: 'Gray', brand: '', item_type: 'found', category: 'Clothing and uniforms', location: 'Grand Stand' }
  ];
  assert.equal(filterReports(rows, {}).length, 2);
  assert.equal(filterReports(rows, { q: 'WOODEN' }).length, 1);
  assert.equal(filterReports(rows, { item_type: 'found' })[0].item_name, 'Gray hoodie');
  assert.equal(filterReports(rows, { item_type: 'lost', location: 'Grand Stand' }).length, 0);
});

test('validateLogin and validateRegistration throw on bad input', () => {
  assert.deepEqual(validateLogin({ email: ' a@b.co ', password: 'x' }), { email: 'a@b.co', password: 'x' });
  assert.throws(() => validateLogin({ email: 'nope', password: 'x' }), ValidationError);
  assert.throws(() => validateRegistration({ full_name: 'Al', email: 'a@b.co', password: 'abcdefgh', confirm: 'abcdefgh' }), /number/);
  assert.throws(() => validateRegistration({ full_name: 'Al', email: 'a@b.co', password: 'abcdefg1', confirm: 'abcdefg2' }), /do not match/);
  assert.equal(validateRegistration({ full_name: 'Al', email: 'a@b.co', password: 'abcdefg1', confirm: 'abcdefg1' }).email, 'a@b.co');
});

test('formatType gives a display label and rejects unknown types', () => {
  assert.equal(formatType('lost'), 'Lost');
  assert.equal(formatType('found'), 'Found');
  assert.throws(() => formatType('misplaced'), ValidationError);
});

import { requireDate, requireOneOf } from '../src/js/logic.js';

test('validateReport round-trips its own output and checks allowed lists', () => {
  const lists = { categories: ['Umbrellas'], locations: ['Oval'] };
  const once = validateReport({ ...form, color: 'Black', reward_amount: '100' }, TODAY, lists);
  assert.deepEqual(validateReport(once, TODAY, lists), once);
  const found = validateReport({ ...form, item_type: 'found' }, TODAY, lists);
  assert.equal(found.reward_amount, null);
  assert.deepEqual(validateReport(found, TODAY, lists), found); // null reward and empty strings are accepted
  assert.throws(() => validateReport({ ...form, category: 'Spaceships' }, TODAY, lists), /valid category/);
});

test('filterReports supports a date range', () => {
  const rows = ['2026-12-01', '2026-12-10', '2026-12-20'].map((d) => ({ item_name: 'x', description: '', color: '', brand: '', date_lost_found: d }));
  assert.equal(filterReports(rows, { from: '2026-12-05', to: '2026-12-15' }).length, 1);
  assert.equal(filterReports(rows, { from: '2026-12-10' }).length, 2);
});

test('requireDate and requireOneOf', () => {
  assert.equal(requireDate('2026-12-10'), '2026-12-10');
  assert.throws(() => requireDate('10 Dec'), ValidationError);
  assert.throws(() => requireOneOf('x', ['a', 'b'], 'Category', 'category'), /valid category/);
});

import { reportStatusAfterDecision } from '../src/js/logic.js';

test('reportStatusAfterDecision maps a decision to the item status', () => {
  assert.equal(reportStatusAfterDecision('Approved'), 'Claimed');
  assert.equal(reportStatusAfterDecision('Rejected'), 'Reported');
  assert.equal(reportStatusAfterDecision('Pending Info'), 'Claim Pending');
  assert.throws(() => reportStatusAfterDecision('Maybe'), ValidationError);
});

import { safeRedirect } from '../src/js/logic.js';

test('safeRedirect allows pages of this site and refuses everything else', () => {
  assert.equal(safeRedirect('report.html'), 'report.html');
  assert.equal(safeRedirect('item.html?id=8'), 'item.html?id=8');
  assert.equal(safeRedirect('my.html'), 'my.html');
  for (const bad of ['https://evil.example', '//evil.example', 'javascript:alert(1)', '/etc/passwd', '../x.html', 'a.html#x', '', null, undefined]) {
    assert.equal(safeRedirect(bad), 'index.html', String(bad));
  }
  assert.equal(safeRedirect('nope', 'login.html'), 'login.html');
});
