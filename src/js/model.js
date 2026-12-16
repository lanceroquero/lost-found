// The model holds the application state and talks to data sources.
// It never touches the DOM. Today the data is sample data; Activity 5 swaps in fetch().
import { categories, locations } from './config.js';
import { items as sampleItems } from './sample-data.js';
import {
  filterReports, findMatches, validateReport, validateClaim, validateLogin, validateRegistration
} from './logic.js';

export const state = {
  items: [],
  categories,
  locations,
  search: { filters: {}, shown: [], total: 0 },
  current: null,
  matches: [],
  claim: { submitted: false }
};

export const loadItems = () => {
  state.items = sampleItems.map((item) => ({ ...item, status: 'Reported' }));
};

export const setFilters = (filters) => {
  state.search = { filters, shown: filterReports(state.items, filters), total: state.items.length };
};

export const loadItem = (id) => {
  state.current = state.items.find((item) => item.id === Number(id)) ?? null;
  state.matches = state.current?.item_type === 'lost' ? findMatches(state.current, state.items) : [];
  state.claim = { submitted: false };
  return state.current;
};

export const addReport = (formData, today) => {
  const report = validateReport(formData, today);
  const id = Math.max(0, ...state.items.map((item) => item.id)) + 1;
  const item = { ...report, id, status: 'Reported' };
  state.items.push(item);
  state.current = item;
  state.matches = item.item_type === 'lost' ? findMatches(item, state.items) : [];
  return item;
};

export const submitClaim = (proof) => {
  if (!state.current) throw new Error('No item is open.');
  const text = validateClaim(proof);
  state.current.status = 'Claim Pending';
  state.claim = { submitted: true, itemId: state.current.id, proof: text, status: 'Pending' };
  return state.claim;
};

export const checkLogin = (data) => validateLogin(data);
export const checkRegistration = (data) => validateRegistration(data);
