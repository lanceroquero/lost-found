// DOM side of form prevalidation. The rules themselves live in logic.js and
// throw ValidationError; here we catch the error and show its message.
import {
  ValidationError, requireText, requireMinLength, requireEmail, requireDigit, requireNotFuture, requireNonNegative
} from './logic.js';
import { todayLocal } from './utils.js';

// Run a throwing rule and turn the result into '' (valid) or a message.
const toMessage = (run) => {
  try {
    run();
    return '';
  } catch (error) {
    if (error instanceof ValidationError) return error.message;
    throw error;
  }
};

export const rules = {
  required: (label) => (value) => toMessage(() => requireText(value, label)),
  minLength: (min, label) => (value) => (value.trim() ? toMessage(() => requireMinLength(value, min, label)) : ''),
  email: (value) => (value ? toMessage(() => requireEmail(value)) : ''),
  hasNumber: (label) => (value) => (value ? toMessage(() => requireDigit(value, label)) : ''),
  notFuture: (label) => (value) => (value ? toMessage(() => requireNotFuture(value, todayLocal(), label)) : ''),
  nonNegative: (label) => (value) => (value === '' ? '' : toMessage(() => requireNonNegative(Number(value), label))),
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
