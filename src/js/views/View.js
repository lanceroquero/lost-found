import { escapeHtml } from '../utils.js';

// Base class for every view. A view only touches the DOM: it never calls the model.
export default class View {
  _parent = null;
  _data;

  constructor(selector) {
    this._parent = document.querySelector(selector);
  }

  render(data) {
    this._data = data;
    this._clear();
    this._parent.insertAdjacentHTML('afterbegin', this._generateMarkup());
  }

  // Targeted update: only changed text and attributes are touched, so typed
  // input values and focus survive. If the structure differs, re-render instead.
  update(data) {
    this._data = data;
    const next = document.createRange().createContextualFragment(this._generateMarkup());
    const nextEls = [...next.querySelectorAll('*')];
    const currentEls = [...this._parent.querySelectorAll('*')];
    const sameShape = nextEls.length === currentEls.length && nextEls.every((el, i) => el.tagName === currentEls[i].tagName);
    if (!sameShape) return this.render(data);

    nextEls.forEach((nextEl, i) => {
      const currentEl = currentEls[i];
      if (nextEl.isEqualNode(currentEl)) return;
      if (nextEl.children.length === 0 && nextEl.textContent !== currentEl.textContent) {
        currentEl.textContent = nextEl.textContent;
      }
      [...currentEl.attributes].forEach(({ name }) => {
        if (!nextEl.hasAttribute(name)) currentEl.removeAttribute(name);
      });
      [...nextEl.attributes].forEach(({ name, value }) => currentEl.setAttribute(name, value));
    });
  }

  renderSpinner() {
    this._parent.innerHTML = '<div class="spinner" role="status"><span class="visually-hidden">Loading</span></div>';
  }

  renderError(message) {
    this._parent.innerHTML = `<p class="error form-error" role="alert">${escapeHtml(message)}</p>`;
  }

  // Show text in the element marked data-status inside this view.
  renderMessage(message) {
    const slot = this._parent.querySelector('[data-status]');
    slot.hidden = false;
    slot.textContent = message;
  }

  // Add <option> elements to a <select> inside this view.
  _fillSelect(select, values) {
    select.insertAdjacentHTML(
      'beforeend',
      values.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('')
    );
  }

  _clear() {
    this._parent.innerHTML = '';
  }

  _generateMarkup() {
    return '';
  }
}
