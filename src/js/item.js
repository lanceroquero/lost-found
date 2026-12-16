import { items } from './data.js';
import { escapeHtml } from './utils.js';
import { attachValidation, rules } from './validate.js';
import { ValidationError, validateClaim, findMatches, formatDate, formatReward } from './logic.js';

const detail = document.querySelector('#detail');
const id = Number(new URLSearchParams(location.search).get('id'));
const item = items.find((entry) => entry.id === id);

const claimForm = `
  <h2>Is this yours?</h2>
  <form id="claim-form" class="stack" novalidate>
    <div class="field">
      <label for="proof_description">Describe something only the owner would know *</label>
      <textarea id="proof_description" name="proof_description" rows="4" aria-describedby="proof-error"></textarea>
      <p class="error" id="proof-error" role="alert"></p>
    </div>
    <p class="actions"><button class="btn primary" type="submit">Submit claim</button></p>
  </form>
  <p id="claim-status" class="panel" hidden aria-live="polite"></p>`;

// Likely matches for a lost report, scored by the pure function in logic.js.
const matchesSection = (lost) => {
  const matches = findMatches(lost, items);
  if (matches.length === 0) return '<h2>Possible matches</h2><p class="muted">No likely matches among the current found reports.</p>';
  const rows = matches.map(({ report, score }) => `
    <li class="found">
      <span class="badge found">${score}% match</span>
      <h3><a href="item.html?id=${report.id}">${escapeHtml(report.name)}</a></h3>
      <p>${escapeHtml(report.location)}, found ${formatDate(report.date)}</p>
    </li>`).join('');
  return `<h2>Possible matches</h2><ul class="results">${rows}</ul>`;
};

if (!item) {
  detail.innerHTML = '<h1>Report not found</h1><p>This report does not exist. <a href="index.html">Go back to the list</a> and pick one.</p>';
} else {
  const { type, name, category, color, brand, location: place, date, description, reward } = item;
  document.title = `${name} | DOrSU Lost & Found`;
  detail.className = 'detail';
  detail.innerHTML = `
    <h1>${escapeHtml(name)}</h1>
    <p><span class="badge ${type}">${type === 'lost' ? 'Lost' : 'Found'}</span></p>
    <dl>
      <dt>Category</dt><dd>${escapeHtml(category)}</dd>
      <dt>Color</dt><dd>${escapeHtml(color) || 'Not given'}</dd>
      <dt>Brand</dt><dd>${escapeHtml(brand) || 'Not given'}</dd>
      <dt>Location</dt><dd>${escapeHtml(place)}</dd>
      <dt>Date</dt><dd>${formatDate(date)}</dd>
      ${typeof reward === 'number' ? `<dt>Reward</dt><dd>${formatReward(reward)}</dd>` : ''}
    </dl>
    <p>${escapeHtml(description)}</p>
    ${type === 'found'
      ? claimForm
      : `${matchesSection(item)}<p class="panel">Did you find this item? <a href="report.html">Report it as found</a> so the owner can be notified.</p>`}`;

  const form = document.querySelector('#claim-form');
  if (form) {
    attachValidation(
      form,
      { proof_description: [rules.required('Proof'), rules.minLength(20, 'Proof')] },
      ({ proof_description }) => {
        const status = document.querySelector('#claim-status');
        status.hidden = false;
        try {
          validateClaim(proof_description);
          status.textContent = 'Your claim passed the checks. Sending claims to an administrator will work once the server is connected.';
        } catch (error) {
          if (!(error instanceof ValidationError)) throw error;
          status.textContent = error.message;
        }
      }
    );
  }
}
