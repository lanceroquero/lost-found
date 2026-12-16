// The model holds the application state and talks to the server with fetch().
// It never touches the DOM.
import { categories, locations } from './config.js';
import { ValidationError, validateReport, validateClaim, validateLogin, validateRegistration } from './logic.js';

export const state = {
  categories,
  locations,
  search: { filters: {}, shown: [], total: 0 },
  current: null,
  matches: [],
  claim: { submitted: false }
};

// Send a request to the API. 400 and 409 become ValidationError so the UI can show the message.
const request = async (url, { method = 'GET', body } = {}) => {
  const response = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (response.ok) return payload;
  if (response.status === 400 || response.status === 409) {
    throw new ValidationError(payload.error ?? 'The request was not accepted.', payload.field);
  }
  const error = new Error(payload.error ?? `Request failed (${response.status}).`);
  error.status = response.status;
  throw error;
};

let searchTicket = 0;

// Returns false when a newer search started meanwhile, so a slow old answer is ignored.
export const searchReports = async (filters) => {
  const ticket = ++searchTicket;
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const { reports, total } = await request(`/api/reports?${params}`);
  if (ticket !== searchTicket) return false;
  state.search = { filters, shown: reports, total };
  return true;
};

export const loadItem = async (id) => {
  state.current = null;
  state.matches = [];
  state.claim = { submitted: false };
  try {
    state.current = await request(`/api/reports/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error.status === 404 || error instanceof ValidationError) return null;
    throw error;
  }
  if (state.current.item_type === 'lost') {
    state.matches = (await request(`/api/reports/${state.current.report_id}/matches`)).matches;
  }
  return state.current;
};

export const addReport = async (formData, today) => {
  const clean = validateReport(formData, today, { categories, locations }); // fast feedback; the server checks again
  const item = await request('/api/reports', { method: 'POST', body: clean });
  state.current = item;
  state.matches = item.item_type === 'lost' ? (await request(`/api/reports/${item.report_id}/matches`)).matches : [];
  return item;
};

export const submitClaim = async (proof) => {
  if (!state.current) throw new Error('No item is open.');
  const text = validateClaim(proof);
  const claim = await request(`/api/reports/${state.current.report_id}/claims`, {
    method: 'POST',
    body: { proof_description: text }
  });
  state.current.status = 'Claim Pending';
  state.claim = { submitted: true, claim_id: claim.claim_id, status: claim.claim_status };
  return state.claim;
};

export const checkLogin = (data) => validateLogin(data);
export const checkRegistration = (data) => validateRegistration(data);
