import { attachValidation, rules } from './validate.js';

const loginForm = document.querySelector('#login-form');
const registerForm = document.querySelector('#register-form');
const status = document.querySelector('#auth-status');
const tabs = { login: [document.querySelector('#tab-login'), loginForm], register: [document.querySelector('#tab-register'), registerForm] };

const showTab = (name) => {
  Object.entries(tabs).forEach(([key, [tab, panel]]) => {
    tab.setAttribute('aria-selected', String(key === name));
    panel.hidden = key !== name;
  });
  status.hidden = true;
};
Object.entries(tabs).forEach(([key, [tab]]) => tab.addEventListener('click', () => showTab(key)));

const passed = (message) => () => {
  status.hidden = false;
  status.textContent = message;
};

attachValidation(
  loginForm,
  { email: [rules.required('Email'), rules.email], password: [rules.required('Password')] },
  passed('Your details passed the checks. Real sign-in starts once the server and database are connected.')
);

attachValidation(
  registerForm,
  {
    full_name: [rules.required('Full name'), rules.minLength(2, 'Full name')],
    email: [rules.required('Email'), rules.email],
    password: [rules.required('Password'), rules.minLength(8, 'Password'), rules.hasNumber('Password')],
    confirm: [rules.required('Confirmation'), rules.matches('password', 'The passwords do not match.')]
  },
  passed('Your details passed the checks. Accounts will be saved once the server and database are connected.')
);
