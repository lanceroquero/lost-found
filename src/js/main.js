// Runs on every page: highlight the current nav link and set the footer year.
const here = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('.site-header nav a').forEach((link) => {
  if (link.getAttribute('href') === here) link.setAttribute('aria-current', 'page');
});
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();
