import {
  apiRequest, calculateFee, clearToken, formatBRL, formatPercent,
  getToken, maskDocument, moneyInput, setupInstallments, showToast
} from './api.js';
import { describeMovement, filterStatement, statementCsv } from './statement.js';
import { createPixCharge, pixQrSvg } from './pix-billing.js';
import { salesBreakdown } from './sales-breakdown.js';

const $ = (selector) => document.querySelector(selector);
const sale = $('#sale-form');
const withdrawal = $('#withdrawal-form');
const dialog = $('#withdrawal-dialog');
const receipt = $('#receipt-dialog');
const refundButton = $('#refund-sale');
const machineDialog = $('#machine-order-dialog');
const machineForm = $('#machine-order-form');
const pixDialog = $('#pix-charge-dialog');
const pixForm = $('#pix-charge-form');
const pixResult = $('#pix-charge-result');
const pixError = $('#pix-charge-error');
const payPix = $('#pay-pix-charge');
const installments = setupInstallments(sale);
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const demoCard = '4532 0000 0000 8910';
const maskedCard = '4532 •••• •••• 8910';
let transactions = [];
let filter = 'todas';
let search = '';
let balance = null;
let balanceHidden = false;
let receiptItem;
let machines = [];
let pixCharge;
let cardLockKey;
let cardLocked = false;

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function renderReceipt(item, detail) {
  receiptItem = item;
  refundButton.hidden = item.tipo !== 'venda' || Boolean(item.estornada);
  const fields = {
    'ID da transação': detail.id, 'Data / hora': detail.date, Tipo: detail.type,
    Modalidade: detail.mode, Bandeira: item.bandeira, 'Valor bruto': detail.gross,
    'Taxa aplicada': detail.fee, 'Valor líquido': detail.net
  };
  if (item.estornada) fields.Situação = 'Estornada';
  if (item.estorno_de_id) fields['Venda original'] = `#${item.estorno_de_id}`;
  $('#receipt-details').replaceChildren(...Object.entries(fields).map(([label, value]) => {
    const row = node('div', undefined, label === 'Valor líquido' ? 'amount-total' : undefined);
    row.append(node('dt', label), node('dd', value));
    return row;
  }));
}

function openReceipt(item, detail) {
  $('#receipt-error').textContent = '';
  renderReceipt(item, detail);
  receipt.showModal();
}

$('#print-receipt').addEventListener('click', () => window.print());

function renderStatement() {
  const rows = filterStatement(transactions, filter, search).map(({ item, detail }) => {
    const row = node('tr', undefined, 'receipt-row');
    const type = node('td');
    const trigger = node('button', undefined, 'receipt-trigger');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', `Comprovante: ${detail.type} ${detail.id}`);
    const icon = node('i', undefined, `ph ${item.estorno_de_id ? 'ph-arrow-u-up-left' : item.tipo === 'saque' ? 'ph-arrow-up-right' : item.modalidade === 'pix' ? 'ph-qr-code' : 'ph-credit-card'}`);
    icon.setAttribute('aria-hidden', 'true');
    trigger.append(icon, document.createTextNode(detail.type));
    type.append(trigger);
    if (item.estornada) type.append(document.createTextNode(' '), node('span', 'Estornada', 'badge'));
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
    if (item.tipo !== 'venda' || item.estornada) continue;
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

function renderSalesBreakdown() {
  const groups = salesBreakdown(transactions);
  $('#sales-breakdown-empty').hidden = groups.some(({ count }) => count > 0);
  $('#sales-breakdown').replaceChildren(...groups.map(({ label, count, amount, share }) => {
    const item = node('li');
    const heading = node('div', undefined, 'sales-breakdown-heading');
    heading.append(node('strong', label), node('span', formatBRL(amount)));
    const progress = node('progress', undefined, 'bank-progress');
    progress.max = 100;
    progress.value = share;
    progress.setAttribute('aria-label', `Participação de ${label} no valor bruto`);
    const details = node('div', undefined, 'sales-breakdown-meta');
    details.append(node('span', `${count} ${count === 1 ? 'venda' : 'vendas'}`), node('span', formatPercent(share)));
    item.append(heading, progress, details);
    return item;
  }));
}

function renderAccount(summary) {
  const { saldo_atual, ...totals } = summary;
  balance = saldo_atual;
  renderBalance();
  for (const [key, value] of Object.entries(totals)) document.getElementById(key).textContent = formatBRL(value);
  const withdrawals = transactions.filter(({ tipo, estorno_de_id }) => tipo === 'saque' && !estorno_de_id).length;
  const sales = transactions.filter(({ tipo, estornada }) => tipo === 'venda' && !estornada).length;
  $('#sales-count').textContent = `${sales} vendas`;
  $('#withdrawal-count').textContent = `${withdrawals} saques`;
  const share = (value) => totals.total_bruto ? `${formatPercent(value / totals.total_bruto * 100)} do bruto` : 'Sem vendas';
  $('#fee-ratio').textContent = share(totals.total_taxas);
  $('#net-ratio').textContent = share(totals.total_liquido);
  renderStatement();
  renderChart();
  renderSalesBreakdown();
}

function renderMachines(pedidos) {
  machines = pedidos;
  const select = sale.elements.maquininha_id;
  const selected = select.value;
  select.options.length = 1;
  const cards = pedidos.map((pedido) => {
    select.add(new Option(`${pedido.modelo} · ${pedido.protocolo}`, pedido.id));
    const card = node('article');
    const status = { Entregue: 'delivered', 'Em trânsito': 'transit' }[pedido.status] ?? '';
    card.append(node('h3', pedido.modelo), node('p', pedido.protocolo, 'protocol'),
      node('p', pedido.endereco_entrega, 'muted'), node('span', pedido.status, `badge ${status}`));
    return card;
  });
  if (pedidos.some(({ id }) => String(id) === selected)) select.value = selected;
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

$('#export-statement').addEventListener('click', () => {
  const rows = filterStatement(transactions, filter, search);
  const url = URL.createObjectURL(new Blob([statementCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = node('a');
  link.href = url;
  link.download = 'soft-bank-extrato.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(rows.length ? 'Extrato exportado em CSV.' : 'CSV exportado sem transações para os filtros atuais.');
});

refundButton.addEventListener('click', async () => {
  const item = receiptItem;
  if (refundButton.disabled || !item || item.tipo !== 'venda' || item.estornada) return;
  if (!window.confirm(`Estornar a venda #${item.id}? ${formatBRL(item.valor_liquido)} será debitado do saldo.`)) return;
  refundButton.disabled = true;
  $('#receipt-error').textContent = '';
  try {
    const { venda, estorno, resumo } = await apiRequest(`/transacoes/${item.id}/estornar`, { method: 'POST' });
    if (receiptItem.id === item.id && receipt.open) {
      receipt.querySelector('[autofocus]').focus();
      renderReceipt(venda, describeMovement(venda));
    }
    transactions = [estorno, ...transactions.filter(({ id }) => id !== estorno.id)
      .map((current) => current.id === venda.id ? venda : current)];
    renderAccount(resumo);
    showToast('Venda estornada.');
  } catch (error) {
    handleError(error, $('#receipt-error'));
  } finally {
    refundButton.disabled = false;
  }
});

$('#open-machine-order').addEventListener('click', () => {
  $('#machine-order-error').textContent = '';
  machineDialog.showModal();
});
$('#close-machine-order').addEventListener('click', () => machineDialog.close());
machineForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = machineForm.querySelector('[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  const errorField = $('#machine-order-error');
  errorField.textContent = '';
  const body = Object.fromEntries(new FormData(machineForm));
  if (!body.endereco_entrega.trim()) delete body.endereco_entrega;
  try {
    const { pedido, protocolo } = await apiRequest('/pedidos/adicional', { method: 'POST', body });
    renderMachines([pedido, ...machines]);
    machineForm.reset();
    machineDialog.close();
    showToast(`Pedido confirmado: ${protocolo}.`);
  } catch (error) {
    handleError(error, errorField);
  } finally {
    submit.disabled = false;
  }
});

async function refreshStatement() {
  const { transacoes, resumo } = await apiRequest('/transacoes');
  transactions = transacoes;
  renderAccount(resumo);
}

async function completeMovement(saldo, onSuccess) {
  balance = saldo;
  renderBalance();
  onSuccess();
  try {
    await refreshStatement();
  } catch (error) {
    if (error.status === 401) location.replace('/login');
    else showToast('Movimento salvo. Recarregue a página para atualizar o extrato.', 'error');
  }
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
      await completeMovement(saldo_atual, () => {
        form.reset();
        onSuccess();
      });
    } catch (error) {
      handleError(error, errorField);
    } finally {
      submit.disabled = false;
    }
  });
}

function clearPixCharge() {
  pixCharge = undefined;
  pixResult.hidden = true;
  pixError.textContent = '';
}

$('#open-pix-charge').addEventListener('click', () => {
  pixForm.reset();
  clearPixCharge();
  pixDialog.showModal();
});
$('#close-pix-charge').addEventListener('click', () => pixDialog.close());
pixDialog.addEventListener('cancel', (event) => {
  if (payPix.disabled) event.preventDefault();
});
pixForm.addEventListener('input', clearPixCharge);
pixForm.addEventListener('submit', (event) => {
  event.preventDefault();
  clearPixCharge();
  try {
    pixCharge = createPixCharge(pixForm.elements.valor.value, pixForm.elements.descricao.value);
    $('#pix-charge-qr').innerHTML = pixQrSvg(pixCharge.payload);
    $('#pix-charge-payload').value = pixCharge.payload;
    pixResult.hidden = false;
  } catch (error) {
    handleError(error, pixError);
  }
});
$('#copy-pix-charge').addEventListener('click', async () => {
  const payload = $('#pix-charge-payload');
  try {
    await navigator.clipboard.writeText(payload.value);
    showToast('Código Pix demonstrativo copiado.');
  } catch {
    payload.select();
    pixError.textContent = 'Não foi possível copiar automaticamente. Copie o código selecionado.';
  }
});
payPix.addEventListener('click', async () => {
  if (!pixCharge || payPix.disabled) return;
  pixError.textContent = '';
  const controls = [...pixForm.elements, payPix];
  controls.forEach((control) => { control.disabled = true; });
  try {
    const { saldo_atual } = await apiRequest('/transacoes', {
      method: 'POST',
      body: {
        valor_bruto: pixCharge.amount, modalidade: 'pix', bandeira: 'Pix',
        descricao: pixCharge.descricao || 'Cobrança Pix QR Code'
      }
    });
    await completeMovement(saldo_atual, () => {
      pixDialog.close();
      showToast('Pagamento Pix simulado recebido.');
    });
  } catch (error) {
    handleError(error, pixError);
  } finally {
    controls.forEach((control) => { control.disabled = false; });
  }
});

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
const copyCard = $('#copy-card');
const lockCard = $('#lock-card');
function renderCardNumber(showNumber) {
  cardToggle.setAttribute('aria-pressed', String(showNumber));
  cardToggle.querySelector('span').textContent = showNumber ? 'Ocultar número' : 'Mostrar número';
  setEye(cardToggle, showNumber);
  $('#card-number').textContent = showNumber ? demoCard : maskedCard;
}
function renderCardLock() {
  $('#card-lock-overlay').hidden = !cardLocked;
  lockCard.querySelector('span').textContent = cardLocked ? 'Desbloquear cartão' : 'Bloquear cartão';
  lockCard.querySelector('i').className = cardLocked ? 'ph ph-lock-open' : 'ph ph-lock';
  cardToggle.disabled = copyCard.disabled = cardLocked;
  if (cardLocked) renderCardNumber(false);
}
lockCard.addEventListener('click', () => {
  const next = !cardLocked;
  try {
    localStorage.setItem(cardLockKey, String(next));
  } catch {
    showToast('Não foi possível salvar o estado do cartão.', 'error');
    return;
  }
  cardLocked = next;
  renderCardLock();
  showToast(cardLocked ? 'Cartão demonstrativo bloqueado.' : 'Cartão demonstrativo desbloqueado.');
});
cardToggle.addEventListener('click', () => {
  renderCardNumber(cardToggle.getAttribute('aria-pressed') === 'false');
});
copyCard.addEventListener('click', async () => {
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
    cardLockKey = `soft-bank-card-locked:${cliente.id}`;
    cardLocked = localStorage.getItem(cardLockKey) === 'true';
    renderCardLock();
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
