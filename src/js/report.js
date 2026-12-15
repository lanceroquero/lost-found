import { categories, locations } from './data.js';
import { escapeHtml, fillSelect, todayLocal } from './utils.js';
import { attachValidation, rules } from './validate.js';

const form = document.querySelector('#report-form');
const confirmation = document.querySelector('#confirmation');
const dateInput = form.elements.date_lost_found;

fillSelect(form.elements.category, categories);
fillSelect(form.elements.location, locations);
dateInput.max = todayLocal();

// Wording and the reward field depend on whether the item was lost or found.
const updateWording = () => {
  const isLost = form.elements.item_type.value === 'lost';
  document.querySelector('#location-label').textContent = isLost ? 'Where did you lose it? *' : 'Where did you find it? *';
  document.querySelector('#date-label').textContent = isLost ? 'Date lost *' : 'Date found *';
  document.querySelector('#reward-field').hidden = !isLost;
};
form.querySelectorAll('input[name="item_type"]').forEach((radio) => radio.addEventListener('change', updateWording));
updateWording();

const schema = {
  item_name: [rules.required('Item name'), rules.minLength(3, 'Item name')],
  category: [rules.required('Category')],
  location: [rules.required('Location')],
  date_lost_found: [rules.required('Date'), rules.notFuture('Date')],
  description: [rules.required('Description'), rules.minLength(15, 'Description')],
  photo: [rules.imageFile],
  reward_amount: [rules.nonNegative('Reward')]
};

attachValidation(form, schema, ({ item_type, item_name, category, location, date_lost_found }) => {
  form.hidden = true;
  confirmation.hidden = false;
  confirmation.innerHTML = `
    <h2>Report checked</h2>
    <p>Your ${item_type} report for <strong>${escapeHtml(item_name)}</strong> (${escapeHtml(category)}, ${escapeHtml(location)}, ${escapeHtml(date_lost_found)}) passed all checks.</p>
    <p class="muted">Saving reports starts once the server is connected.</p>
    <p class="actions"><a class="btn primary" href="report.html">Report another item</a><a class="btn" href="index.html">Browse reports</a></p>`;
});
