import View from './View.js';
import { escapeHtml } from '../utils.js';
import { formatDate, formatType } from '../logic.js';

class MyReportsView extends View {
  constructor() {
    super('#my-reports');
  }

  addHandlerCancel(handler) {
    this._parent.addEventListener('click', (event) => {
      const button = event.target.closest('[data-cancel]');
      if (button && window.confirm('Cancel this report? This cannot be undone.')) handler(Number(button.dataset.cancel));
    });
  }

  _report({ report_id, item_type, item_name, location, date_lost_found, status }) {
    return `
      <li class="${item_type}">
        <span class="badge ${item_type}">${formatType(item_type)}</span>
        <h3><a href="item.html?id=${report_id}">${escapeHtml(item_name)}</a></h3>
        <p>${escapeHtml(location)}, ${formatDate(date_lost_found)}. Status: <strong>${escapeHtml(status)}</strong></p>
        <p><button type="button" class="btn small" data-cancel="${report_id}" ${status === 'Reported' ? '' : 'disabled'}>Cancel report</button></p>
      </li>`;
  }

  _claim({ report_id, item_name, claim_status, decision_date }) {
    return `
      <li class="found">
        <span class="badge">${escapeHtml(claim_status)}</span>
        <h3><a href="item.html?id=${report_id}">${escapeHtml(item_name)}</a></h3>
        <p>${decision_date ? `Decided on ${escapeHtml(decision_date)}.` : 'Waiting for an administrator to review your proof.'}</p>
      </li>`;
  }

  _generateMarkup() {
    const { reports, claims } = this._data;
    return `
      <h2>My reports</h2>
      ${reports.length
        ? `<ul class="results">${reports.map((r) => this._report(r)).join('')}</ul>`
        : '<p class="muted">You have not reported anything yet. <a href="report.html">Report an item</a>.</p>'}
      <h2>My claims</h2>
      ${claims.length
        ? `<ul class="results">${claims.map((c) => this._claim(c)).join('')}</ul>`
        : '<p class="muted">You have not claimed any item.</p>'}`;
  }
}

export default new MyReportsView();
