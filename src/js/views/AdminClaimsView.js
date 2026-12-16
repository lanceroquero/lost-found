import View from './View.js';
import { escapeHtml } from '../utils.js';

const DECISIONS = ['Approved', 'Rejected', 'Pending Info'];

class AdminClaimsView extends View {
  constructor() {
    super('#admin-claims');
  }

  addHandlerDecide(handler) {
    this._parent.addEventListener('click', (event) => {
      const button = event.target.closest('[data-decision]');
      if (button) handler(Number(button.dataset.claim), button.dataset.decision);
    });
  }

  _row(claim) {
    const open = ['Pending', 'Pending Info'].includes(claim.claim_status);
    const actions = open
      ? DECISIONS.map((d) => `<button type="button" class="btn small" data-claim="${claim.claim_id}" data-decision="${d}">${d}</button>`).join(' ')
      : `Decided ${escapeHtml(claim.decision_date ?? '')}`;
    return `
      <tr>
        <td><a href="item.html?id=${claim.report_id}">${escapeHtml(claim.item_name)}</a><br><span class="muted">${escapeHtml(claim.location)}</span></td>
        <td>${escapeHtml(claim.claimant_name)}<br><span class="muted">${escapeHtml(claim.claimant_email)}</span></td>
        <td>${escapeHtml(claim.proof_description)}</td>
        <td><strong>${escapeHtml(claim.claim_status)}</strong></td>
        <td>${actions}</td>
      </tr>`;
  }

  _generateMarkup() {
    const rows = this._data.length
      ? this._data.map((c) => this._row(c)).join('')
      : '<tr><td colspan="5" class="muted">No claims yet.</td></tr>';
    return `
      <h2>Claims</h2>
      <p class="error form-error" data-status hidden role="alert"></p>
      <div class="table-wrap"><table>
        <thead><tr><th>Item</th><th>Claimant</th><th>Proof</th><th>Status</th><th>Decision</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>`;
  }
}

export default new AdminClaimsView();
