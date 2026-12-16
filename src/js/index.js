import { items, categories, locations } from './data.js';
import { escapeHtml, fillSelect } from './utils.js';
import { formatDate, formatReward } from './logic.js';

const form = document.querySelector('#search-form');
const list = document.querySelector('#results');
const count = document.querySelector('#result-count');

fillSelect(form.elements.category, categories);
fillSelect(form.elements.location, locations);

const card = ({ id, type, name, category, location, date, reward }) => `
  <li class="${type}">
    <span class="badge ${type}">${type === 'lost' ? 'Lost' : 'Found'}</span>
    <h3><a href="item.html?id=${id}">${escapeHtml(name)}</a></h3>
    <p>${escapeHtml(category)}, ${escapeHtml(location)}</p>
    <p class="muted">${type === 'lost' ? 'Lost' : 'Found'} on ${formatDate(date)}${typeof reward === 'number' ? `, reward ${formatReward(reward)}` : ''}</p>
  </li>`;

const render = () => {
  const { q, type, category, location } = Object.fromEntries(new FormData(form));
  const needle = q.trim().toLowerCase();
  const shown = items.filter((item) =>
    (!type || item.type === type) &&
    (!category || item.category === category) &&
    (!location || item.location === location) &&
    (!needle || `${item.name} ${item.description} ${item.color} ${item.brand}`.toLowerCase().includes(needle))
  );
  list.innerHTML = shown.length
    ? shown.map(card).join('')
    : '<li class="empty">No reports match. Clear a filter, or <a href="report.html">report the item</a> yourself.</li>';
  count.textContent = `Showing ${shown.length} of ${items.length} reports`;
};

form.addEventListener('input', render);
form.addEventListener('submit', (event) => { event.preventDefault(); render(); });
render();
