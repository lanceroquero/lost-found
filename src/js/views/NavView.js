import View from './View.js';
import { escapeHtml } from '../utils.js';

// The header menu changes with the login state: guests, users and administrators see different links.
class NavView extends View {
  constructor() {
    super('.site-header nav');
  }

  addHandlerLogout(handler) {
    this._parent.addEventListener('click', (event) => {
      if (event.target.closest('[data-logout]')) handler();
    });
  }

  _generateMarkup() {
    const user = this._data;
    const here = location.pathname.split('/').pop() || 'index.html';
    const links = [['index.html', 'Browse'], ['report.html', 'Report an item']];
    if (user) links.push(['my.html', 'My reports'], ['notifications.html', 'Notifications']);
    if (user?.role === 'admin') links.push(['admin.html', 'Admin']);
    if (!user) links.push(['login.html', 'Log in']);

    const anchors = links.map(([href, label]) => `<a href="${href}"${href === here ? ' aria-current="page"' : ''}>${label}</a>`).join('');
    const account = user ? `<span class="nav-user">${escapeHtml(user.full_name)}</span><button type="button" class="link-button" data-logout>Log out</button>` : '';
    return anchors + account;
  }
}

export default new NavView();
