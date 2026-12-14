import { calculateFee, formatBRL, formatPercent, moneyInput, setupInstallments } from './api.js';

const form = document.querySelector('#simulator-form');
const installments = setupInstallments(form);
const presets = form.querySelectorAll('[data-amount]');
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
  document.querySelector('#fee-breakdown').hidden = !fee;
  if (fee) document.querySelector('#net-share').style.width = `${fee.net / fee.gross * 100}%`;
  presets.forEach((button) => {
    button.setAttribute('aria-pressed', String(Boolean(fee) && fee.gross === Number(moneyInput(button.dataset.amount))));
  });
}
presets.forEach((button) => button.addEventListener('click', () => {
  form.elements.valor_bruto.value = button.dataset.amount;
  preview();
}));
form.addEventListener('input', preview);
form.addEventListener('submit', (event) => event.preventDefault());
preview();
