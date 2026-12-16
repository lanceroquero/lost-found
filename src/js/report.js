import { categories, locations, items } from './data.js';
import { escapeHtml, fillSelect, todayLocal } from './utils.js';
import { attachValidation, rules } from './validate.js';
import { ValidationError, validateReport, findMatches, formatDate, formatReward } from './logic.js';

const form = document.querySelector('#report-form');
const confirmation = document.querySelector('#confirmation');
const banner = document.querySelector('#form-error');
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

const matchList = (report) => {
  if (report.type !== 'lost') return '';
  const matches = findMatches(report, items);
  if (matches.length === 0) return '<p class="muted">No likely matches among the current found reports.</p>';
  const rows = matches.map(({ report: found, score }) => `<li class="found"><span class="badge found">${score}% match</span><h3><a href="item.html?id=${found.id}">${escapeHtml(found.name)}</a></h3><p>${escapeHtml(found.location)}, found ${formatDate(found.date)}</p></li>`).join('');
  return `<h3>Possible matches</h3><ul class="results">${rows}</ul>`;
};

const showConfirmation = (report) => {
  form.hidden = true;
  confirmation.hidden = false;
  confirmation.innerHTML = `
    <h2>Report checked</h2>
    <p>Your ${report.type} report for <strong>${escapeHtml(report.name)}</strong> (${escapeHtml(report.category)}, ${escapeHtml(report.location)}, ${formatDate(report.date)}) passed all checks.${report.reward === null ? '' : ` Reward offered: ${formatReward(report.reward)}.`}</p>
    ${matchList(report)}
    <p class="muted">Saving reports starts once the server is connected.</p>
    <p class="actions"><a class="btn primary" href="report.html">Report another item</a><a class="btn" href="index.html">Browse reports</a></p>`;
};

attachValidation(form, schema, (data) => {
  banner.textContent = '';
  try {
    showConfirmation(validateReport(data, todayLocal()));
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error; // real bugs should not be hidden
    banner.textContent = error.message;
  }
});
