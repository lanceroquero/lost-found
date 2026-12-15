import { items } from './data.js';
import { escapeHtml } from './utils.js';
import { attachValidation, rules } from './validate.js';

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

if (!item) {
  detail.innerHTML = '<h1>Report not found</h1><p>This report does not exist. <a href="index.html">Go back to the list</a> and pick one.</p>';
} else {
  const { type, name, category, color, brand, location: place, date, description } = item;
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
      <dt>Date</dt><dd>${escapeHtml(date)}</dd>
    </dl>
    <p>${escapeHtml(description)}</p>
    ${type === 'found' ? claimForm : '<p class="panel">Did you find this item? <a href="report.html">Report it as found</a> so the owner can be notified.</p>'}`;

  const form = document.querySelector('#claim-form');
  if (form) {
    attachValidation(
      form,
      { proof_description: [rules.required('Proof'), rules.minLength(20, 'Proof')] },
      () => {
        const status = document.querySelector('#claim-status');
        status.hidden = false;
        status.textContent = 'Your claim passed the checks. Sending claims to an administrator will work once the server is connected.';
      }
    );
  }
}
