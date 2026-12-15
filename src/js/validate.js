// Form prevalidation: each rule returns '' when valid, or an error message.
import { todayLocal } from './utils.js';

export const rules = {
  required: (label) => (value) => (value.trim() ? '' : `${label} is required.`),
  minLength: (min, label) => (value) =>
    !value.trim() || value.trim().length >= min ? '' : `${label} must be at least ${min} characters.`,
  email: (value) => (!value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Enter a valid email address, like name@example.com.'),
  hasNumber: (label) => (value) => (!value || /\d/.test(value) ? '' : `${label} must include at least one number.`),
  notFuture: (label) => (value) => (!value || value <= todayLocal() ? '' : `${label} cannot be in the future.`),
  nonNegative: (label) => (value) => (value === '' || Number(value) >= 0 ? '' : `${label} cannot be negative.`),
  matches: (otherName, message) => (value, form) => (value === form.elements[otherName].value ? '' : message),
  imageFile: (_value, _form, input) => {
    const [file] = input.files;
    if (!file) return '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPG, PNG or WebP image.';
    return file.size <= 5 * 1024 * 1024 ? '' : 'The photo must be 5 MB or smaller.';
  }
};

const setError = (input, message) => {
  const slot = input.closest('.field').querySelector('.error');
  slot.textContent = message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
};

// Run one field's rules in order and show the first error.
const checkField = (form, name, checks) => {
  const input = form.elements[name];
  const message = checks.map((check) => check(input.value, form, input)).find(Boolean) ?? '';
  setError(input, message);
  return !message;
};

// schema = { fieldName: [rule, rule] }. onValid receives the form data.
export const attachValidation = (form, schema, onValid) => {
  Object.entries(schema).forEach(([name, checks]) => {
    const input = form.elements[name];
    input.addEventListener('blur', () => checkField(form, name, checks));
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') checkField(form, name, checks);
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const failed = Object.entries(schema).filter(([name, checks]) => !checkField(form, name, checks));
    if (failed.length > 0) {
      form.elements[failed[0][0]].focus();
      return;
    }
    onValid(Object.fromEntries(new FormData(form)));
  });
};
