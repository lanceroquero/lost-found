import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    rules: { 'no-var': 'error', 'prefer-const': 'error', eqeqeq: 'error', 'no-unused-vars': 'error' }
  },
  // Browser code. logic.js and model.js are excluded on purpose: they get no browser globals,
  // so any use of document or window in them is reported as an undefined variable.
  { files: ['src/**/*.js'], ignores: ['src/js/logic.js', 'src/js/model.js'], languageOptions: { globals: globals.browser } },
  { files: ['tests/**/*.js', 'eslint.config.js'], languageOptions: { globals: globals.node } },
  {
    files: ['src/js/views/**/*.js'],
    rules: { 'no-restricted-imports': ['error', { patterns: ['**/model.js', '**/controller.js'] }] }
  }
];
