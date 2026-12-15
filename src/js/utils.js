// Small helpers shared by every page.
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Escape text before putting it inside an HTML template string.
export const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (ch) => entities[ch]);

// Today's date as YYYY-MM-DD in the user's local time zone.
export const todayLocal = () => new Date().toLocaleDateString('en-CA');

// Fill a <select> with options built from an array of strings.
export const fillSelect = (select, values) => {
  select.insertAdjacentHTML(
    'beforeend',
    values.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('')
  );
};
