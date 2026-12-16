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

// Run an async model action. Validation messages go to the view; server or network
// failures are logged and shown as a friendly message.
const guard = async (action, onError) => {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ValidationError) return onError(error);
    console.error(error);
    return onError(new Error('Something went wrong. Check that the server is running and try again.'));
  }
};

// ---------- browse page ----------
const controlSearch = () =>
  guard(
    async () => {
      const current = await model.searchReports(searchView.getFilters());
      if (current) resultsView.update(model.state.search);
    },
    (error) => resultsView.renderError(error.message)
  );

const initBrowse = () => {
  searchView.renderOptions(model.state);
  searchView.addHandlerSearch(controlSearch);
  resultsView.renderSpinner();
  controlSearch();
};

// ---------- item page ----------
const controlClaim = (proof) =>
  guard(
    async () => {
      await model.submitClaim(proof);
      claimView.update(model.state.claim);
    },
    (error) => claimView.update({ submitted: false, error: error.message })
  );

const initItem = () => {
  itemDetailsView.renderSpinner();
  return guard(
    async () => {
      const item = await model.loadItem(new URLSearchParams(location.search).get('id'));
      if (!item) return itemDetailsView.renderError('This report does not exist.');

      itemDetailsView.render(item);
      if (item.item_type === 'lost') {
        matchesView.render(model.state.matches);
      } else {
        claimView.render(model.state.claim);
        claimView.addHandlerSubmit(controlClaim);
      }
    },
    (error) => itemDetailsView.renderError(error.message)
  );
};

// ---------- report page ----------
const controlAddReport = (formData) =>
  guard(
    async () => {
      const item = await model.addReport(formData, todayLocal());
      reportFormView.hide();
      confirmationView.render(item);
      if (item.item_type === 'lost') matchesView.render(model.state.matches);
    },
    (error) => reportFormView.showError(error.message)
  );

const initReport = () => {
  reportFormView.renderOptions({ categories: model.state.categories, locations: model.state.locations, maxDate: todayLocal() });
  reportFormView.addHandlerSubmit(controlAddReport);
};

// ---------- login page ----------
const controlLogin = (data) => {
  guard(
    async () => {
      model.checkLogin(data);
      loginView.renderMessage('Your details passed the checks. Real sign-in starts once the server and database are connected.');
    },
    (error) => loginView.renderMessage(error.message)
  );
};

const controlRegister = (data) => {
  guard(
    async () => {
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
