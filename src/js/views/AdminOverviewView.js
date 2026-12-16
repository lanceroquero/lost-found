import View from './View.js';
import { escapeHtml } from '../utils.js';

class AdminOverviewView extends View {
  constructor() {
    super('#admin-overview');
  }

  _stat(label, value) {
    return `<div class="stat"><strong>${value}</strong><span>${escapeHtml(label)}</span></div>`;
  }

  _generateMarkup() {
    const { summary, logs } = this._data;
    const stats = [
      this._stat('lost reports this week', summary.new_reports.lost),
      this._stat('found reports this week', summary.new_reports.found),
      this._stat('claims waiting', summary.claims.Pending + summary.claims['Pending Info']),
      this._stat('items claimed', summary.items_by_status.Claimed),
      this._stat('matches found', summary.matches)
    ].join('');
    const entries = logs.slice(0, 15).map((l) => `<li><span class="muted">${escapeHtml(l.action_date)}</span> ${escapeHtml(l.full_name ?? 'System')}: ${escapeHtml(l.action)}</li>`).join('');
    return `
      <h2>Weekly summary</h2>
      <div class="stats">${stats}</div>
      <h2>Recent activity</h2>
      <ul class="log">${entries}</ul>`;
  }
}

export default new AdminOverviewView();
