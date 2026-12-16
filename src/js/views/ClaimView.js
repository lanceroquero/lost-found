import View from './View.js';
import { escapeHtml } from '../utils.js';

// The claim form is re-drawn with update(), so text the user typed is kept.
class ClaimView extends View {
  constructor() {
    super('#claim-section');
  }

  addHandlerSubmit(handler) {
    this._parent.addEventListener('submit', (event) => {
      event.preventDefault();
      handler(this._parent.querySelector('#proof_description').value);
    });
  }

  _generateMarkup() {
    const { submitted = false, error = '', loggedIn = false, next = 'index.html' } = this._data;
    if (!loggedIn) {
      return `<h2>Is this yours?</h2><p class="panel"><a href="login.html?next=${encodeURIComponent(next)}">Log in</a> to submit a claim. An administrator checks your proof before the item is released.</p>`;
    }
    return `
      <h2>Is this yours?</h2>
      <form id="claim-form" class="stack" novalidate>
        <div class="field">
          <label for="proof_description">Describe something only the owner would know *</label>
          <textarea id="proof_description" name="proof_description" rows="4" aria-describedby="proof-error" aria-invalid="${error ? 'true' : 'false'}"></textarea>
          <p class="error" id="proof-error" role="alert">${escapeHtml(error)}</p>
        </div>
        <p class="actions"><button class="btn primary" type="submit" ${submitted ? 'disabled' : ''}>Submit claim</button></p>
      </form>
      <p class="panel" role="status" ${submitted ? '' : 'hidden'}>${submitted ? 'Your claim passed the checks. Sending claims to an administrator will work once the server is connected.' : ''}</p>`;
  }
}

export default new ClaimView();
