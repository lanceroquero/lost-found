import View from './View.js';
import { escapeHtml } from '../utils.js';
import { formatDate } from '../logic.js';

class NotificationsView extends View {
  constructor() {
    super('#notifications');
  }

  _generateMarkup() {
    if (this._data.length === 0) return '<p class="muted">No matches yet. You will see a match here when a found item looks like something you lost.</p>';
    const rows = this._data.map((n) => `
      <li class="found">
        <span class="badge found">${n.match_score}% match</span>
        <h3>Possible match for your lost <a href="item.html?id=${n.lost_report_id}">${escapeHtml(n.lost_item_name)}</a></h3>
        <p>A found item, <a href="item.html?id=${n.found_report_id}">${escapeHtml(n.found_item_name)}</a>, was handed in at ${escapeHtml(n.found_location)} on ${formatDate(n.found_date)}.</p>
      </li>`).join('');
    return `<ul class="results">${rows}</ul>`;
  }
}

export default new NotificationsView();
