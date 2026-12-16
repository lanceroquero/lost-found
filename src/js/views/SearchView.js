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
    this._parent.addEventListener('input', () => handler());
    this._parent.addEventListener('submit', (event) => {
      event.preventDefault();
      handler();
    });
  }
}

export default new SearchView();
