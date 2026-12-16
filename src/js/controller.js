// The controller connects the model and the views. It is the only module that
// knows about both. Views publish events through their addHandler... methods.
import * as model from './model.js';
import { ValidationError, safeRedirect } from './logic.js';
import { todayLocal } from './utils.js';
import searchView from './views/SearchView.js';
import resultsView from './views/ResultsView.js';
import itemDetailsView from './views/ItemDetailsView.js';
import matchesView from './views/MatchesView.js';
import claimView from './views/ClaimView.js';
import reportFormView from './views/ReportFormView.js';
import confirmationView from './views/ConfirmationView.js';
import loginView from './views/LoginView.js';
import navView from './views/NavView.js';
import myReportsView from './views/MyReportsView.js';
import notificationsView from './views/NotificationsView.js';
import adminOverviewView from './views/AdminOverviewView.js';
import adminClaimsView from './views/AdminClaimsView.js';
import adminUsersView from './views/AdminUsersView.js';
import { startInactivityTimer } from './inactivity.js';

const currentPage = () => `${location.pathname.split('/').pop() || 'index.html'}${location.search}`;

const endSession = (target) => {
  model.logout();
  location.href = target;
};

// Pages that need a login send visitors to the login page first.
const requireLogin = () => {
  if (model.state.user) return true;
  location.replace(`login.html?next=${encodeURIComponent(currentPage())}`);
  return false;
};

// Run an async model action. Validation messages go to the view; server or network
// failures are logged and shown as a friendly message.
const guard = async (action, onError) => {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ValidationError) return onError(error);
    if (error.status === 401) return endSession('login.html?expired=1'); // the server says the session is over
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
const claimData = (extra = {}) => ({ ...model.state.claim, loggedIn: Boolean(model.state.user), next: currentPage(), ...extra });

const controlClaim = (proof) =>
  guard(
    async () => {
      await model.submitClaim(proof);
      claimView.update(claimData());
    },
    (error) => claimView.update(claimData({ submitted: false, error: error.message }))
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
        claimView.render(claimData());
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
  if (!requireLogin()) return;
  reportFormView.renderOptions({ categories: model.state.categories, locations: model.state.locations, maxDate: todayLocal() });
  reportFormView.addHandlerSubmit(controlAddReport);
};

// ---------- login page ----------
const controlLogin = (data) =>
  guard(
    async () => {
      await model.login(data);
      location.href = safeRedirect(new URLSearchParams(location.search).get('next'));
    },
    (error) => loginView.renderMessage(error.message)
  );

const controlRegister = (data) =>
  guard(
    async () => {
      await model.register(data);
      location.href = safeRedirect(new URLSearchParams(location.search).get('next'));
    },
    (error) => loginView.renderMessage(error.message)
  );

const initLogin = () => {
  loginView.addHandlerLogin(controlLogin);
  loginView.addHandlerRegister(controlRegister);
  if (new URLSearchParams(location.search).get('expired')) loginView.renderMessage('Your session timed out. Please log in again.');
};

// ---------- my reports and notifications ----------
const controlCancel = (id) =>
  guard(
    async () => {
      await model.cancelReport(id);
      myReportsView.render(model.state.my);
    },
    (error) => myReportsView.renderMessage(error.message)
  );

const initMy = () => {
  if (!requireLogin()) return;
  myReportsView.renderSpinner();
  guard(
    async () => {
      await model.loadMyReports();
      myReportsView.render(model.state.my);
      myReportsView.addHandlerCancel(controlCancel);
    },
    (error) => myReportsView.renderError(error.message)
  );
};

const initNotifications = () => {
  if (!requireLogin()) return;
  notificationsView.renderSpinner();
  guard(
    async () => {
      await model.loadNotifications();
      notificationsView.render(model.state.notifications);
    },
    (error) => notificationsView.renderError(error.message)
  );
};

// ---------- administrator page ----------
const renderAdmin = () => {
  const { summary, logs, claims, users } = model.state.admin;
  adminOverviewView.render({ summary, logs });
  adminClaimsView.render(claims);
  adminUsersView.render({ users, selfId: model.state.user.user_id });
};

const controlDecide = (claimId, decision) =>
  guard(
    async () => {
      await model.decideClaim(claimId, decision);
      renderAdmin();
    },
    (error) => adminClaimsView.renderMessage(error.message)
  );

const controlAccountStatus = (userId, status) =>
  guard(
    async () => {
      await model.setAccountStatus(userId, status);
      renderAdmin();
    },
    (error) => adminUsersView.renderMessage(error.message)
  );

const initAdmin = () => {
  if (!requireLogin()) return;
  if (model.state.user.role !== 'admin') return adminOverviewView.renderError('This page is for administrators only.');
  adminOverviewView.renderSpinner();
  adminClaimsView.addHandlerDecide(controlDecide);
  adminUsersView.addHandlerStatus(controlAccountStatus);
  guard(
    async () => {
      await model.loadAdmin();
      renderAdmin();
    },
    (error) => adminOverviewView.renderError(error.message)
  );
};

// ---------- every page ----------
const initCommon = () => {
  model.restoreSession();
  navView.render(model.state.user);
  navView.addHandlerLogout(() => endSession('index.html'));
  if (model.state.user) startInactivityTimer(15, () => endSession('login.html?expired=1'));
};

const pages = { browse: initBrowse, item: initItem, report: initReport, login: initLogin, my: initMy, notifications: initNotifications, admin: initAdmin };
initCommon();
pages[document.body.dataset.page]?.();
