// The controller connects the model and the views. It is the only module that
// knows about both. Views publish events through their addHandler... methods.
import * as model from './model.js';
import { ValidationError } from './logic.js';
import { todayLocal } from './utils.js';
import searchView from './views/SearchView.js';
import resultsView from './views/ResultsView.js';
import itemDetailsView from './views/ItemDetailsView.js';
import matchesView from './views/MatchesView.js';
import claimView from './views/ClaimView.js';
import reportFormView from './views/ReportFormView.js';
import confirmationView from './views/ConfirmationView.js';
import loginView from './views/LoginView.js';

// Run a model action; show validation messages, rethrow real bugs.
const guard = (action, onInvalid) => {
  try {
    return action();
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error;
    return onInvalid(error);
  }
};

// ---------- browse page ----------
const controlSearch = () => {
  model.setFilters(searchView.getFilters());
  resultsView.update(model.state.search);
};

const initBrowse = () => {
  model.loadItems();
  searchView.renderOptions(model.state);
  searchView.addHandlerSearch(controlSearch);
  controlSearch();
};

// ---------- item page ----------
const controlClaim = (proof) => {
  guard(
    () => {
      model.submitClaim(proof);
      claimView.update(model.state.claim);
    },
    (error) => claimView.update({ submitted: false, error: error.message })
  );
};

const initItem = () => {
  model.loadItems();
  itemDetailsView.renderSpinner();
  const item = model.loadItem(new URLSearchParams(location.search).get('id'));
  if (!item) return itemDetailsView.renderError('This report does not exist.');

  itemDetailsView.render(item);
  if (item.item_type === 'lost') {
    matchesView.render(model.state.matches);
  } else {
    claimView.render(model.state.claim);
    claimView.addHandlerSubmit(controlClaim);
  }
};

// ---------- report page ----------
const controlAddReport = (formData) => {
  guard(
    () => {
      const item = model.addReport(formData, todayLocal());
      reportFormView.hide();
      confirmationView.render(item);
      if (item.item_type === 'lost') matchesView.render(model.state.matches);
    },
    (error) => reportFormView.showError(error.message)
  );
};

const initReport = () => {
  model.loadItems();
  reportFormView.renderOptions({ categories: model.state.categories, locations: model.state.locations, maxDate: todayLocal() });
  reportFormView.addHandlerSubmit(controlAddReport);
};

// ---------- login page ----------
const controlLogin = (data) => {
  guard(
    () => {
      model.checkLogin(data);
      loginView.renderMessage('Your details passed the checks. Real sign-in starts once the server and database are connected.');
    },
    (error) => loginView.renderMessage(error.message)
  );
};

const controlRegister = (data) => {
  guard(
    () => {
      model.checkRegistration(data);
      loginView.renderMessage('Your details passed the checks. Accounts will be saved once the server and database are connected.');
    },
    (error) => loginView.renderMessage(error.message)
  );
};

const initLogin = () => {
  loginView.addHandlerLogin(controlLogin);
  loginView.addHandlerRegister(controlRegister);
};

const pages = { browse: initBrowse, item: initItem, report: initReport, login: initLogin };
pages[document.body.dataset.page]?.();
