import View from './View.js';
import { escapeHtml } from '../utils.js';
import { formatDate } from '../logic.js';

class MatchesView extends View {
  constructor() {
    super('#matches');
  }

  _generateMarkup() {
    if (this._data.length === 0) {
      return '<h2>Possible matches</h2><p class="muted">No likely matches among the current found reports.</p>';
    }
    const rows = this._data.map(({ report, score }) => `
      <li class="found">
        <span class="badge found">${score}% match</span>
        <h3><a href="item.html?id=${report.report_id}">${escapeHtml(report.item_name)}</a></h3>
        <p>${escapeHtml(report.location)}, found ${formatDate(report.date_lost_found)}</p>
      </li>`).join('');
    return `<h2>Possible matches</h2><ul class="results">${rows}</ul>`;
  }
}

export default new MatchesView();
