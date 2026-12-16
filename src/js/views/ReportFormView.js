import View from './View.js';
import { fillSelect } from '../utils.js';
import { attachValidation, rules } from '../validate.js';

const schema = {
  item_name: [rules.required('Item name'), rules.minLength(3, 'Item name')],
  category: [rules.required('Category')],
  location: [rules.required('Location')],
  date_lost_found: [rules.required('Date'), rules.notFuture('Date')],
  description: [rules.required('Description'), rules.minLength(15, 'Description')],
  photo: [rules.imageFile],
  reward_amount: [rules.nonNegative('Reward')]
};

class ReportFormView extends View {
  constructor() {
    super('#report-form');
    if (!this._parent) return;
    this._parent.querySelectorAll('input[name="item_type"]').forEach((radio) => radio.addEventListener('change', () => this._updateWording()));
    this._updateWording();
  }

  renderOptions({ categories, locations, maxDate }) {
    fillSelect(this._parent.elements.category, categories);
    fillSelect(this._parent.elements.location, locations);
    this._parent.elements.date_lost_found.max = maxDate;
  }

  // Wording and the reward field depend on whether the item was lost or found.
  _updateWording() {
    const isLost = this._parent.elements.item_type.value === 'lost';
    document.querySelector('#location-label').textContent = isLost ? 'Where did you lose it? *' : 'Where did you find it? *';
    document.querySelector('#date-label').textContent = isLost ? 'Date lost *' : 'Date found *';
    document.querySelector('#reward-field').hidden = !isLost;
  }

  addHandlerSubmit(handler) {
    attachValidation(this._parent, schema, (data) => {
      this.showError('');
      handler(data);
    });
  }

  showError(message) {
    this._parent.querySelector('#form-error').textContent = message;
  }

  hide() {
    this._parent.hidden = true;
  }
}

export default new ReportFormView();
