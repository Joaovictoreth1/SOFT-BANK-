import {
  apiRequest, calculateFee, clearToken, formatBRL, formatPercent,
  getToken, maskDocument, moneyInput, setupInstallments, showToast
} from './api.js';
import { filterStatement } from './statement.js';

const $ = (selector) => document.querySelector(selector);
const sale = $('#sale-form');
const withdrawal = $('#withdrawal-form');
const dialog = $('#withdrawal-dialog');
const installments = setupInstallments(sale);
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const demoCard = '4532 0000 0000 8910';
const maskedCard = '4532 •••• •••• 8910';
let transactions = [];
let filter = 'todas';
let search = '';
let balance = null;
let balanceHidden = false;

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function openReceipt(item, detail) {
  const fields = {
    'ID da transação': detail.id, 'Data / hora': detail.date, Tipo: detail.type,
    Modalidade: detail.mode, Bandeira: item.bandeira, 'Valor bruto': detail.gross,
    'Taxa aplicada': detail.fee, 'Valor líquido': detail.net
  };
  $('#receipt-details').replaceChildren(...Object.entries(fields).map(([label, value]) => {
    const row = node('div', undefined, label === 'Valor líquido' ? 'amount-total' : undefined);
    row.append(node('dt', label), node('dd', value));
    return row;
  }));
  $('#receipt-dialog').showModal();
}

function renderStatement() {
  const rows = filterStatement(transactions, filter, search).map(({ item, detail }) => {
    const row = node('tr', undefined, 'receipt-row');
    const type = node('td');
    const trigger = node('button', undefined, 'receipt-trigger');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', `Comprovante: ${detail.type} ${detail.id}`);
    const icon = node('i', undefined, `ph ${item.tipo === 'saque' ? 'ph-arrow-up-right' : item.modalidade === 'pix' ? 'ph-qr-code' : 'ph-credit-card'}`);
    icon.setAttribute('aria-hidden', 'true');
    trigger.append(icon, document.createTextNode(detail.type));
    type.append(trigger);
    if (item.tipo === 'saque') type.append(node('small', item.descricao));
    row.append(node('td', detail.date), type, node('td', detail.mode), node('td', item.bandeira),
      node('td', detail.gross), node('td', detail.fee),
      node('td', detail.net, item.tipo === 'saque' ? 'negative' : undefined));
    row.addEventListener('click', () => {
      trigger.focus();
      openReceipt(item, detail);
    });
    return row;
  });
  $('#statement-rows').replaceChildren(...rows);
  $('#statement-empty').hidden = rows.length > 0;
}

function renderChart() {
  const now = new Date();
  const days = new Map();
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 9);
  for (let offset = 9; offset >= 0; offset--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    days.set(shortDate.format(day), 0);
  }
  for (const item of transactions) {
    if (item.tipo !== 'venda') continue;
    const date = new Date(item.created_at);
    const key = shortDate.format(date);
    if (date >= first && days.has(key)) days.set(key, days.get(key) + Math.round(item.valor_bruto * 100));
  }
  const max = Math.max(...days.values());
  const chart = $('#sales-chart');
  chart.hidden = !max;
  $('#chart-empty').hidden = Boolean(max);
  chart.replaceChildren(...(!max ? [] : Array.from(days, ([day, cents]) => {
    const column = node('div', undefined, 'chart-day');
    const label = `${day}: ${formatBRL(cents / 100)}`;
    column.setAttribute('role', 'listitem');
    column.setAttribute('aria-label', label);
    column.title = label;
    const track = node('div', undefined, 'chart-track');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 30 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const bar = document.createElementNS(svg.namespaceURI, 'rect');
    const height = cents / max * 100;
    bar.setAttribute('x', '2');
    bar.setAttribute('y', 100 - height);
    bar.setAttribute('width', '26');
    bar.setAttribute('height', height);
    bar.setAttribute('rx', '3');
    bar.setAttribute('fill', 'currentColor');
    svg.append(bar);
    track.append(svg);
    column.append(track, node('small', day));
    return column;
  })));
}

function renderAccount(summary) {
  const { saldo_atual, ...totals } = summary;
  balance = saldo_atual;
  renderBalance();
  for (const [key, value] of Object.entries(totals)) document.getElementById(key).textContent = formatBRL(value);
  const withdrawals = transactions.filter(({ tipo }) => tipo === 'saque').length;
  $('#sales-count').textContent = `${transactions.length - withdrawals} vendas`;
  $('#withdrawal-count').textContent = `${withdrawals} saques`;
  const share = (value) => totals.total_bruto ? `${formatPercent(value / totals.total_bruto * 100)} do bruto` : 'Sem vendas';
  $('#fee-ratio').textContent = share(totals.total_taxas);
  $('#net-ratio').textContent = share(totals.total_liquido);
  renderStatement();
  renderChart();
}

function renderMachines(pedidos) {
  const select = sale.elements.maquininha_id;
  const cards = pedidos.map((pedido) => {
    select.add(new Option(`${pedido.modelo} · ${pedido.protocolo}`, pedido.id));
    const card = node('article');
    const status = { Entregue: 'delivered', 'Em trânsito': 'transit' }[pedido.status] ?? '';
    card.append(node('h3', pedido.modelo), node('p', pedido.protocolo, 'protocol'),
      node('p', pedido.endereco_entrega, 'muted'), node('span', pedido.status, `badge ${status}`));
    return card;
  });
  $('#machine-list').replaceChildren(...cards);
  $('#machines-empty').hidden = cards.length > 0;
}

function previewSale() {
  const { valor_bruto, modalidade, bandeira } = sale.elements;
  const pix = modalidade.value === 'pix';
  for (const option of bandeira.options) option.disabled = option.hidden = (option.value === 'Pix') !== pix;
  if (pix) bandeira.value = 'Pix';
  else if (!bandeira.value || bandeira.value === 'Pix') bandeira.value = 'Visa';
  const result = calculateFee(valor_bruto.value, modalidade.value, installments());
  $('#pdv-net').textContent = result ? formatBRL(result.net) : '—';
  $('#pdv-fee').textContent = result ? `Taxa: ${formatPercent(result.rate)} · ${formatBRL(result.fee)}`
    : valor_bruto.value ? 'Informe um valor válido com até duas casas decimais.' : 'Informe o valor da venda.';
}

function handleError(error, field) {
  if (error.status === 401) {
    location.replace('/login');
    return;
  }
  field.textContent = error.message;
  showToast(error.message, 'error');
}

async function refreshStatement() {
  const { transacoes, resumo } = await apiRequest('/transacoes');
  transactions = transacoes;
  renderAccount(resumo);
}

function bindMovement(form, errorField, path, readBody, onSuccess) {
  const submit = form.querySelector('[type="submit"]');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    errorField.textContent = '';
    submit.disabled = true;
    try {
      const body = readBody(Object.fromEntries(new FormData(form)));
      const { saldo_atual } = await apiRequest(path, { method: 'POST', body });
      balance = saldo_atual;
      renderBalance();
      form.reset();
      onSuccess();
      try {
        await refreshStatement();
      } catch (error) {
        if (error.status === 401) location.replace('/login');
        else showToast('Movimento salvo. Recarregue a página para atualizar o extrato.', 'error');
      }
    } catch (error) {
      handleError(error, errorField);
    } finally {
      submit.disabled = false;
    }
  });
}

function validAmount(value) {
  const amount = moneyInput(value);
  if (!amount) throw new Error('Informe um valor positivo com até duas casas decimais.');
  return amount;
}

sale.addEventListener('input', previewSale);
bindMovement(sale, $('#sale-error'), '/transacoes', (body) => ({
  ...body, valor_bruto: validAmount(body.valor_bruto), parcelas: installments(),
  maquininha_id: body.maquininha_id ? Number(body.maquininha_id) : null
}), () => {
  previewSale();
  showToast('Venda confirmada.');
});
bindMovement(withdrawal, $('#withdrawal-error'), '/saques', (body) => ({
  ...body, valor: validAmount(body.valor), descricao: body.descricao.trim()
}), () => {
  dialog.close();
  showToast('Transferência Pix simulada concluída.');
});

document.querySelectorAll('[data-withdrawal]').forEach((button) => button.addEventListener('click', () => {
  $('#withdrawal-error').textContent = '';
  dialog.showModal();
}));
$('#close-withdrawal').addEventListener('click', () => dialog.close());
$('#filters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  filter = button.dataset.filter;
  $('#filters').querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  renderStatement();
});

const searchFields = [$('#quick-search'), $('#statement-search')];
searchFields.forEach((field) => field.addEventListener('input', () => {
  searchFields.forEach((other) => { if (field !== other) other.value = field.value; });
  search = field.value;
  renderStatement();
}));
$('#quick-search').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') $('#statement-search').focus();
});

const balanceToggle = $('#toggle-balance');
function renderBalance() {
  $('#saldo_atual').textContent = balanceHidden ? 'R$ •••••' : balance === null ? '—' : formatBRL(balance);
}
function setEye(button, hidden) {
  button.querySelector('i').className = `ph ph-eye${hidden ? '-slash' : ''}`;
}
balanceToggle.addEventListener('click', () => {
  balanceHidden = !balanceHidden;
  balanceToggle.setAttribute('aria-pressed', String(balanceHidden));
  balanceToggle.setAttribute('aria-label', balanceHidden ? 'Mostrar saldo' : 'Ocultar saldo');
  setEye(balanceToggle, balanceHidden);
  renderBalance();
});
const cardToggle = $('#toggle-card');
cardToggle.addEventListener('click', () => {
  const showNumber = cardToggle.getAttribute('aria-pressed') === 'false';
  cardToggle.setAttribute('aria-pressed', String(showNumber));
  cardToggle.querySelector('span').textContent = showNumber ? 'Ocultar número' : 'Mostrar número';
  setEye(cardToggle, showNumber);
  $('#card-number').textContent = showNumber ? demoCard : maskedCard;
});
$('#copy-card').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(demoCard.replaceAll(' ', ''));
    showToast('Número demonstrativo copiado.');
  } catch {
    showToast('Não foi possível copiar o número demonstrativo.', 'error');
  }
});

const sidebar = $('#bank-sidebar');
const openSidebar = $('#open-sidebar');
const closeSidebar = $('#close-sidebar');
const main = $('#bank-main');
const desktop = matchMedia('(min-width: 64rem)');
function setSidebar(open, restoreFocus = false) {
  const drawer = open && !desktop.matches;
  sidebar.inert = !desktop.matches && !drawer;
  sidebar.classList.toggle('drawer-open', drawer);
  closeSidebar.hidden = !drawer;
  main.inert = drawer;
  openSidebar.setAttribute('aria-expanded', String(drawer));
  if (drawer) sidebar.querySelector('nav a').focus();
  else if (restoreFocus) openSidebar.focus();
}
openSidebar.addEventListener('click', () => setSidebar(true));
closeSidebar.addEventListener('click', () => setSidebar(false, true));
desktop.addEventListener('change', () => setSidebar(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !closeSidebar.hidden) setSidebar(false, true);
});
const nav = $('#bank-nav');
function updateNav() {
  const hash = location.hash || '#visao-geral';
  nav.querySelectorAll('a').forEach((link) => {
    if (link.hash === hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
nav.addEventListener('click', (event) => {
  if (event.target.closest('a') && !desktop.matches) setSidebar(false, true);
});
window.addEventListener('hashchange', updateNav);
updateNav();
setSidebar(false);

function logout() {
  clearToken();
  location.replace('/login');
}
$('#logout').addEventListener('click', logout);
window.addEventListener('storage', () => { if (!getToken()) logout(); });

async function start() {
  if (!getToken()) return logout();
  try {
    const [{ cliente }, { pedidos }] = await Promise.all([apiRequest('/auth/me'), apiRequest('/pedidos'), refreshStatement()]);
    $('#merchant-name').textContent = cliente.nome;
    const business = cliente.documento.length === 14;
    $('#merchant-document').textContent = `${business ? 'CNPJ' : 'CPF'}: ${maskDocument(cliente.documento)}`;
    $('#card-holder').textContent = cliente.nome;
    $('#account-badge span').textContent = business ? 'PJ · Sessão verificada' : 'PF · Sessão verificada';
    $('#account-badge').hidden = false;
    renderMachines(pedidos);
    previewSale();
    $('#logout').hidden = false;
    $('#dashboard').hidden = false;
  } catch (error) {
    if (error.status === 401) return logout();
    $('#dashboard-error').hidden = false;
    handleError(error, $('#dashboard-error p'));
  } finally {
    $('#dashboard-loading').hidden = true;
  }
}

start();
