import { apiRequest, calculateFee, formatBRL, formatPercent, getToken, setupInstallments } from './api.js';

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

const form = document.querySelector('#simulator-form');
const installments = setupInstallments(form);
function preview() {
  const { valor_bruto, modalidade } = form.elements;
  const fee = calculateFee(valor_bruto.value, modalidade.value, installments());
  const display = {
    gross: fee && formatBRL(fee.gross),
    rate: fee && formatPercent(fee.rate),
    fee: fee && formatBRL(fee.fee),
    net: fee && formatBRL(fee.net)
  };
  for (const [key, value] of Object.entries(display)) document.querySelector(`#sim-${key}`).textContent = value ?? '—';
  document.querySelector('#simulator-error').textContent = !fee && valor_bruto.value
    ? 'Informe um valor positivo com até duas casas decimais.' : '';
}
form.addEventListener('input', preview);
form.addEventListener('submit', (event) => event.preventDefault());
preview();
