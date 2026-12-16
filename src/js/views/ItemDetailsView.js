import View from './View.js';
import { escapeHtml } from '../utils.js';
import { formatDate, formatReward, formatType } from '../logic.js';

class ItemDetailsView extends View {
  constructor() {
    super('#detail');
  }

  render(item) {
    super.render(item);
    document.title = `${item.item_name} | DOrSU Lost & Found`;
  }

  _generateMarkup() {
    const { item_type: type, item_name: name, category, color, brand, location, date_lost_found: date, description, reward_amount: reward } = this._data;
    return `
      <h1>${escapeHtml(name)}</h1>
      <p><span class="badge ${type}">${formatType(type)}</span></p>
      <dl>
        <dt>Category</dt><dd>${escapeHtml(category)}</dd>
        <dt>Color</dt><dd>${escapeHtml(color) || 'Not given'}</dd>
        <dt>Brand</dt><dd>${escapeHtml(brand) || 'Not given'}</dd>
        <dt>Location</dt><dd>${escapeHtml(location)}</dd>
        <dt>Date</dt><dd>${formatDate(date)}</dd>
        ${typeof reward === 'number' ? `<dt>Reward</dt><dd>${formatReward(reward)}</dd>` : ''}
      </dl>
      <p>${escapeHtml(description)}</p>
      ${type === 'lost' ? '<p class="panel">Did you find this item? <a href="report.html">Report it as found</a> so the owner can be notified.</p>' : ''}`;
  }
}

export default new ItemDetailsView();
