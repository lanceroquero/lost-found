import View from './View.js';

class SearchView extends View {
  constructor() {
    super('#search-form');
  }

  renderOptions({ categories, locations }) {
    this._fillSelect(this._parent.elements.category, categories);
    this._fillSelect(this._parent.elements.location, locations);
  }

  getFilters() {
    return Object.fromEntries(new FormData(this._parent));
  }

  addHandlerSearch(handler) {
    let timer;
    this._parent.addEventListener('input', () => {
      clearTimeout(timer); // wait until the user pauses typing
      timer = setTimeout(handler, 250);
    });
    this._parent.addEventListener('submit', (event) => {
      event.preventDefault();
      handler();
    });
  }
}

export default new SearchView();
