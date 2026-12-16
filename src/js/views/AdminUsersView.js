import View from './View.js';
import { escapeHtml } from '../utils.js';

class AdminUsersView extends View {
  constructor() {
    super('#admin-users');
  }

  addHandlerStatus(handler) {
    this._parent.addEventListener('click', (event) => {
      const button = event.target.closest('[data-user]');
      if (button) handler(Number(button.dataset.user), button.dataset.status);
    });
  }

  _generateMarkup() {
    const { users, selfId } = this._data;
    const rows = users.map((u) => {
      const next = u.account_status === 'active' ? 'suspended' : 'active';
      return `
        <tr>
          <td>${escapeHtml(u.full_name)}</td><td>${escapeHtml(u.email)}</td><td>${escapeHtml(u.role)}</td>
          <td><strong>${escapeHtml(u.account_status)}</strong></td>
          <td><button type="button" class="btn small" data-user="${u.user_id}" data-status="${next}" ${u.user_id === selfId ? 'disabled' : ''}>${next === 'suspended' ? 'Suspend' : 'Activate'}</button></td>
        </tr>`;
    }).join('');
    return `
      <h2>Users</h2>
      <p class="error form-error" data-status hidden role="alert"></p>
      <div class="table-wrap"><table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Account</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>`;
  }
}

export default new AdminUsersView();
