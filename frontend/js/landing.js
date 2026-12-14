import { apiRequest, getToken } from './api.js';
import './landing-simulator.js';

const menu = document.querySelector('#header-menu');
const menuToggle = document.querySelector('#menu-toggle');
function setMenu(open) {
  menu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
}
menuToggle.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('click', (event) => {
  if (!menu.hidden && !menu.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !menu.hidden) {
    setMenu(false);
    menuToggle.focus();
  }
});

if (getToken()) {
  apiRequest('/auth/me').then(() => {
    document.querySelectorAll('[data-account-link]').forEach((link) => { link.href = '/dashboard'; });
  }).catch(() => {});
}
