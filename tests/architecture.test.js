// Guards the MVC rules so a later change cannot quietly break them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../src/js/${path}`, import.meta.url), 'utf8');
const views = readdirSync(new URL('../src/js/views/', import.meta.url)).filter((f) => f.endsWith('.js'));

test('every view except the base class extends View', () => {
  views.filter((f) => f !== 'View.js').forEach((file) => {
    assert.match(read(`views/${file}`), /extends View/, file);
  });
});

test('views never import or call the model or controller', () => {
  views.forEach((file) => {
    assert.doesNotMatch(read(`views/${file}`), /model\.js|controller\.js|auth-store\.js/, file);
  });
});

test('every view exposes handlers through addHandler... methods, not by importing the model', () => {
  const withHandlers = views.filter((f) => /addHandler[A-Z]/.test(read(`views/${f}`)));
  assert.deepEqual(withHandlers.sort(), ['AdminClaimsView.js', 'AdminUsersView.js', 'ClaimView.js', 'LoginView.js', 'MyReportsView.js', 'NavView.js', 'ReportFormView.js', 'SearchView.js']);
});

test('logic.js and model.js contain no DOM or browser storage code', () => {
  ['logic.js', 'model.js'].forEach((file) => {
    assert.doesNotMatch(read(file), /\b(document|window|localStorage|sessionStorage|querySelector)\b/, file);
  });
});

test('no stray globals: no var and no window assignments in src/js', () => {
  const files = ['controller.js', 'model.js', 'logic.js', 'validate.js', 'utils.js', 'config.js', 'main.js', 'auth-store.js', 'inactivity.js', ...views.map((f) => `views/${f}`)];
  files.forEach((file) => {
    assert.doesNotMatch(read(file), /\bvar\s|window\.\w+\s*=/, file);
  });
});
