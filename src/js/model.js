// The model holds the application state and talks to the server with fetch().
// It never touches the DOM. The login token is kept by auth-store.js.
import { categories, locations } from './config.js';
import { ValidationError, validateReport, validateClaim, validateLogin, validateRegistration } from './logic.js';
import { loadSession, saveSession, clearSession } from './auth-store.js';

export const state = {
  categories,
  locations,
  user: null,
  search: { filters: {}, shown: [], total: 0 },
  current: null,
  matches: [],
  claim: { submitted: false },
  my: { reports: [], claims: [] },
  notifications: [],
  admin: { claims: [], users: [], summary: null, logs: [] }
};

// Send a request to the API. 400, 403 and 409 carry a message meant for the user, so they
// become ValidationError. 401 means the session is over; it clears the stored login.
const request = async (url, { method = 'GET', body } = {}) => {
  const session = loadSession();
  const headers = { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(session ? { Authorization: `Bearer ${session.token}` } : {}) };
  const response = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });

  const renewed = response.headers.get('X-Renewed-Token'); // sliding session: the server hands out a fresh token
  if (renewed && session) saveSession({ ...session, token: renewed });

  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (response.ok) return payload;
  if ([400, 403, 409].includes(response.status)) {
    throw new ValidationError(payload.error ?? 'The request was not accepted.', payload.field);
  }
  const error = new Error(payload.error ?? `Request failed (${response.status}).`);
  error.status = response.status;
  if (response.status === 401) {
    clearSession();
    state.user = null;
  }
  throw error;
};

// ---------- session ----------
export const restoreSession = () => {
  state.user = loadSession()?.user ?? null;
  return state.user;
};

const startSession = ({ user, token }) => {
  saveSession({ user, token });
  state.user = user;
  return user;
};

export const login = async (data) => {
  const { email, password } = validateLogin(data);
  try {
    return startSession(await request('/api/auth/login', { method: 'POST', body: { email, password } }));
  } catch (error) {
    if (error.status === 401) throw new ValidationError(error.message); // wrong email or password: show it
    throw error;
  }
};

export const register = async (data) => {
  const { full_name, email } = validateRegistration(data);
  return startSession(await request('/api/auth/register', { method: 'POST', body: { full_name, email, password: data.password, confirm: data.confirm } }));
};

export const logout = () => {
  clearSession();
  state.user = null;
};

// ---------- browse, item, report, claim ----------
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
  const claim = await request(`/api/reports/${state.current.report_id}/claims`, { method: 'POST', body: { proof_description: text } });
  state.current.status = 'Claim Pending';
  state.claim = { submitted: true, claim_id: claim.claim_id, status: claim.claim_status };
  return state.claim;
};

// ---------- my reports, claims, notifications ----------
export const loadMyReports = async () => {
  const [reports, claims] = await Promise.all([request('/api/me/reports'), request('/api/me/claims')]);
  state.my = { reports: reports.reports, claims: claims.claims };
};

export const cancelReport = async (id) => {
  await request(`/api/reports/${id}`, { method: 'DELETE' });
  state.my.reports = state.my.reports.filter((report) => report.report_id !== id);
};

export const loadNotifications = async () => {
  state.notifications = (await request('/api/me/notifications')).notifications;
};

// ---------- administrator ----------
export const loadAdmin = async () => {
  const [claims, users, summary, logs] = await Promise.all([
    request('/api/admin/claims'), request('/api/admin/users'), request('/api/admin/summary'), request('/api/admin/logs')
  ]);
  state.admin = { claims: claims.claims, users: users.users, summary, logs: logs.logs };
};

export const decideClaim = async (id, decision) => {
  await request(`/api/admin/claims/${id}`, { method: 'PATCH', body: { claim_status: decision } });
  await loadAdmin();
};

export const setAccountStatus = async (id, status) => {
  await request(`/api/admin/users/${id}`, { method: 'PATCH', body: { account_status: status } });
  await loadAdmin();
};
