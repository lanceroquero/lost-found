import View from './View.js';
import { attachValidation, rules } from '../validate.js';

const loginSchema = { email: [rules.required('Email'), rules.email], password: [rules.required('Password')] };
const registerSchema = {
  full_name: [rules.required('Full name'), rules.minLength(2, 'Full name')],
  email: [rules.required('Email'), rules.email],
  password: [rules.required('Password'), rules.minLength(8, 'Password'), rules.hasNumber('Password')],
  confirm: [rules.required('Confirmation'), rules.matches('password', 'The passwords do not match.')]
};

class LoginView extends View {
  constructor() {
    super('#auth');
    if (!this._parent) return;
    this._loginForm = this._parent.querySelector('#login-form');
    this._registerForm = this._parent.querySelector('#register-form');
    this._tabs = { login: this._parent.querySelector('#tab-login'), register: this._parent.querySelector('#tab-register') };
    Object.entries(this._tabs).forEach(([name, tab]) => tab.addEventListener('click', () => this._showTab(name)));
  }

  _showTab(name) {
    Object.entries(this._tabs).forEach(([key, tab]) => tab.setAttribute('aria-selected', String(key === name)));
    this._loginForm.hidden = name !== 'login';
    this._registerForm.hidden = name !== 'register';
    this._parent.querySelector('[data-status]').hidden = true;
  }

  addHandlerLogin(handler) {
    attachValidation(this._loginForm, loginSchema, handler);
  }

  addHandlerRegister(handler) {
    attachValidation(this._registerForm, registerSchema, handler);
  }
}

export default new LoginView();
