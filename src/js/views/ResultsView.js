import View from './View.js';
import { escapeHtml } from '../utils.js';
import { formatDate, formatReward, formatType } from '../logic.js';

class ResultsView extends View {
  constructor() {
    super('#results-view');
  }

  _card({ report_id: id, item_type: type, item_name: name, category, location, date_lost_found: date, reward_amount: reward }) {
    const label = formatType(type);
    return `
      <li class="${type}">
        <span class="badge ${type}">${label}</span>
        <h3><a href="item.html?id=${id}">${escapeHtml(name)}</a></h3>
        <p>${escapeHtml(category)}, ${escapeHtml(location)}</p>
        <p class="muted">${label} on ${formatDate(date)}${typeof reward === 'number' ? `, reward ${formatReward(reward)}` : ''}</p>
      </li>`;
  }

  _generateMarkup() {
    const { shown, total } = this._data;
    const rows = shown.length
      ? shown.map((item) => this._card(item)).join('')
      : '<li class="empty">No reports match. Clear a filter, or <a href="report.html">report the item</a> yourself.</li>';
    return `<p class="muted" aria-live="polite">Showing ${shown.length} of ${total} reports</p><ul class="results">${rows}</ul>`;
  }
}

export default new ResultsView();
