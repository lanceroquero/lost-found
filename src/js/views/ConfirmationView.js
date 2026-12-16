import View from './View.js';
import { escapeHtml } from '../utils.js';
import { formatDate, formatReward } from '../logic.js';

class ConfirmationView extends View {
  constructor() {
    super('#confirmation');
  }

  render(item) {
    super.render(item);
    this._parent.hidden = false;
  }

  _generateMarkup() {
    const { type, name, category, location, date, reward } = this._data;
    return `
      <h2>Report checked</h2>
      <p>Your ${type} report for <strong>${escapeHtml(name)}</strong> (${escapeHtml(category)}, ${escapeHtml(location)}, ${formatDate(date)}) passed all checks.${reward === null ? '' : ` Reward offered: ${formatReward(reward)}.`}</p>
      <p class="muted">Saving reports starts once the server is connected.</p>
      <p class="actions"><a class="btn primary" href="report.html">Report another item</a><a class="btn" href="index.html">Browse reports</a></p>`;
  }
}

export default new ConfirmationView();
