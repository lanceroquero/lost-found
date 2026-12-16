// Business rules as pure functions: no DOM, no network, no reading the clock.
// Anything that depends on "today" receives it as an argument.

export const MATCH_THRESHOLD = 60;
export const ARCHIVE_AFTER_DAYS = 90;

export class ValidationError extends Error {
  constructor(message, field = '') {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

const fail = (field, message) => {
  throw new ValidationError(message, field);
};

// ---------- dates ----------
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// Turn 'YYYY-MM-DD' into a UTC timestamp, or throw if it is not a real date.
const toUtcDay = (value, field = '') => {
  const match = ISO_DATE.exec(String(value));
  if (!match) fail(field, 'Enter a valid date.');
  const [year, month, day] = match.slice(1).map(Number);
  const time = Date.UTC(year, month - 1, day);
  const check = new Date(time);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    fail(field, 'Enter a valid date.');
  }
  return time;
};

export const daysBetween = (from, to) => Math.round((toUtcDay(to) - toUtcDay(from)) / 86_400_000);

// ---------- small validators (return the cleaned value or throw) ----------
export const requireText = (value, label, field = '') => {
  if (typeof value !== 'string' || !value.trim()) fail(field, `${label} is required.`);
  return value.trim();
};

export const requireMinLength = (value, min, label, field = '') => {
  const text = requireText(value, label, field);
  if (text.length < min) fail(field, `${label} must be at least ${min} characters.`);
  return text;
};

export const requireEmail = (value, field = 'email') => {
  const text = requireText(value, 'Email', field);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) fail(field, 'Enter a valid email address, like name@example.com.');
  return text;
};

export const requireDigit = (value, label, field = '') => {
  if (!/\d/.test(String(value))) fail(field, `${label} must include at least one number.`);
  return value;
};

export const requireNotFuture = (value, today, label, field = '') => {
  if (daysBetween(today, value) > 0) fail(field, `${label} cannot be in the future.`);
  return value;
};

export const requireOneOf = (value, allowed, label, field = '') => {
  if (!allowed.includes(value)) fail(field, `Choose a valid ${label.toLowerCase()}.`);
  return value;
};

export const requireDate = (value, field = '') => {
  toUtcDay(value, field);
  return value;
};

export const requireNonNegative = (amount, label, field = '') => {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) fail(field, `${label} must be a number.`);
  if (amount < 0) fail(field, `${label} cannot be negative.`);
  return amount;
};

// ---------- reports ----------
// Input and output use the same field names as the form and the ERD.
// Pass { categories, locations } to also check that the chosen values are on the allowed lists.
export const validateReport = (report, today, { categories, locations } = {}) => {
  if (!report || typeof report !== 'object') fail('', 'A report is required.');
  const { item_type, item_name, category, color, brand, location, date_lost_found, description, reward_amount } = report;
  if (!['lost', 'found'].includes(item_type)) fail('item_type', 'Choose whether the item was lost or found.');

  const date = requireText(date_lost_found, 'Date', 'date_lost_found');
  const cleanCategory = requireText(category, 'Category', 'category');
  const cleanLocation = requireText(location, 'Location', 'location');
  if (categories) requireOneOf(cleanCategory, categories, 'Category', 'category');
  if (locations) requireOneOf(cleanLocation, locations, 'Location', 'location');

  const hasReward = item_type === 'lost' && reward_amount !== null && reward_amount !== undefined && String(reward_amount).trim() !== '';
  return {
    item_type,
    item_name: requireMinLength(item_name, 3, 'Item name', 'item_name'),
    category: cleanCategory,
    color: String(color ?? '').trim(),
    brand: String(brand ?? '').trim(),
    location: cleanLocation,
    date_lost_found: requireNotFuture(date, today, 'Date', 'date_lost_found'),
    description: requireMinLength(description, 15, 'Description', 'description'),
    reward_amount: hasReward ? requireNonNegative(Number(reward_amount), 'Reward', 'reward_amount') : null
  };
};

export const validateClaim = (proof) => requireMinLength(proof, 20, 'Proof', 'proof_description');

// ---------- search and accounts ----------
export const filterReports = (reports, { q = '', item_type = '', category = '', location = '', from = '', to = '' } = {}) => {
  const needle = q.trim().toLowerCase();
  return reports.filter((r) =>
    (!item_type || r.item_type === item_type) &&
    (!category || r.category === category) &&
    (!location || r.location === location) &&
    (!from || r.date_lost_found >= from) &&
    (!to || r.date_lost_found <= to) &&
    (!needle || `${r.item_name} ${r.description} ${r.color} ${r.brand}`.toLowerCase().includes(needle))
  );
};

export const validateLogin = ({ email, password } = {}) => ({
  email: requireEmail(email),
  password: requireText(password, 'Password', 'password')
});

export const validateRegistration = ({ full_name, email, password, confirm } = {}) => {
  const name = requireMinLength(full_name, 2, 'Full name', 'full_name');
  const mail = requireEmail(email);
  if (typeof password !== 'string' || password.length < 8) fail('password', 'Password must be at least 8 characters.');
  requireDigit(password, 'Password', 'password');
  if (password !== confirm) fail('confirm', 'The passwords do not match.');
  return { full_name: name, email: mail };
};

// ---------- matching ----------
const same = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();

// Score 0-100: category 35, color 20, location 25, date proximity 20.
export const computeMatchScore = (lost, found) => {
  if (!lost || !found) throw new ValidationError('Both a lost and a found report are needed.');
  if (lost.item_type !== 'lost' || found.item_type !== 'found') {
    throw new ValidationError('A match needs one lost report and one found report.');
  }
  let score = 0;
  if (same(lost.category, found.category)) score += 35;
  if (lost.color && found.color && same(lost.color, found.color)) score += 20;
  if (same(lost.location, found.location)) score += 25;

  const gap = daysBetween(lost.date_lost_found, found.date_lost_found); // a found item cannot predate the loss
  if (gap >= 0) score += gap <= 1 ? 20 : gap <= 3 ? 15 : gap <= 7 ? 10 : gap <= 14 ? 5 : 0;
  return score;
};

export const isMatch = (score, threshold = MATCH_THRESHOLD) => {
  if (typeof score !== 'number' || Number.isNaN(score)) throw new ValidationError('Score must be a number.');
  if (typeof threshold !== 'number' || Number.isNaN(threshold)) throw new ValidationError('Threshold must be a number.');
  return score >= threshold;
};

// Likely matches for one lost report, best first.
export const findMatches = (lost, candidates, threshold = MATCH_THRESHOLD) =>
  candidates
    .filter((report) => report.item_type === 'found')
    .map((report) => ({ report, score: computeMatchScore(lost, report) }))
    .filter(({ score }) => isMatch(score, threshold))
    .sort((a, b) => b.score - a.score);

// ---------- status ----------
export const isArchiveEligible = (report, today) => {
  if (!report) throw new ValidationError('A report is required.');
  return report.status === 'Reported' && daysBetween(report.date_lost_found, today) >= ARCHIVE_AFTER_DAYS;
};

// ---------- safe redirects ----------
// After login the user goes back to the page they asked for. Only a page of this site is allowed,
// never another address such as https://evil.example or //evil.example.
export const safeRedirect = (value, fallback = 'index.html') =>
  (typeof value === 'string' && /^[\w-]+\.html(\?[\w=&.%-]*)?$/.test(value) ? value : fallback);

// ---------- statuses ----------
export const REPORT_STATUSES = ['Reported', 'Claim Pending', 'Claimed', 'Archived'];
export const CLAIM_STATUSES = ['Pending', 'Approved', 'Rejected', 'Pending Info'];
export const CLAIM_DECISIONS = ['Approved', 'Rejected', 'Pending Info'];

// What an administrator's decision does to the item's status.
export const reportStatusAfterDecision = (decision) => {
  if (!CLAIM_DECISIONS.includes(decision)) throw new ValidationError(`Decision must be one of: ${CLAIM_DECISIONS.join(', ')}.`, 'claim_status');
  return { Approved: 'Claimed', Rejected: 'Reported', 'Pending Info': 'Claim Pending' }[decision];
};

// ---------- formatting (Intl) ----------
const pesoFormat = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'long', timeZone: 'UTC' });

export const formatType = (type) => {
  if (!['lost', 'found'].includes(type)) throw new ValidationError('Type must be lost or found.', 'item_type');
  return type === 'lost' ? 'Lost' : 'Found';
};

export const formatReward = (amount) => pesoFormat.format(requireNonNegative(amount, 'Reward'));
export const formatDate = (value) => dateFormat.format(new Date(toUtcDay(value)));
