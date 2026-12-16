// Keeps the login token and user for as long as the browser tab is open (sessionStorage).
// If storage is blocked, the session lives in memory and ends when the page changes.
const KEY = 'dorsu-session';
let memory = null;

const storage = () => {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
};

export const saveSession = (session) => {
  memory = session;
  try {
    storage()?.setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage is full or blocked: the in-memory copy still works for this page.
  }
};

export const loadSession = () => {
  try {
    const raw = storage()?.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Unreadable value: fall back to memory.
  }
  return memory;
};

export const clearSession = () => {
  memory = null;
  try {
    storage()?.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
};
