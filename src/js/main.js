// Runs on every page: set the footer year. The menu is drawn by NavView.
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();
