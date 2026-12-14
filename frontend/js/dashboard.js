import {
  apiRequest, calculateFee, clearToken, formatBRL, formatDateTime, formatPercent,
  getToken, maskDocument, moneyInput, setupInstallments, showToast
} from './api.js';

const $ = (selector) => document.querySelector(selector);
const sale = $('#sale-form');
const withdrawal = $('#withdrawal-form');
const dialog = $('#withdrawal-dialog');
const installments = setupInstallments(sale);
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const modes = { debito: 'Débito', credito_1x: 'Crédito 1x', credito_parcelado: 'Crédito parcelado', pix: 'Pix' };
let transactions = [];
let filter = 'todas';

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function renderStatement() {
  const visible = transactions.filter(({ tipo, modalidade }) =>
    filter === 'todas' || (filter === 'saque' ? tipo === 'saque' : tipo === 'venda' && modalidade === filter));
  const rows = visible.map((item) => {
    const row = node('tr');
    const type = node('td', item.tipo === 'saque' ? 'Saque' : 'Venda');
    if (item.tipo === 'saque') type.append(node('small', item.descricao));
    const mode = modes[item.modalidade] + (item.parcelas > 1 ? ` · ${item.parcelas}x` : '');
    row.append(node('td', formatDateTime(item.created_at)), type, node('td', mode), node('td', item.bandeira),
      node('td', formatBRL(item.valor_bruto)),
      node('td', `${formatPercent(item.taxa_percentual)} · ${formatBRL(item.valor_taxa)}`),
      node('td', formatBRL(item.valor_liquido), item.tipo === 'saque' ? 'negative' : undefined));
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
  for (const [key, value] of Object.entries(summary)) document.getElementById(key).textContent = formatBRL(value);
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
      $('#saldo_atual').textContent = formatBRL(saldo_atual);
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

$('#open-withdrawal').addEventListener('click', () => {
  $('#withdrawal-error').textContent = '';
  dialog.showModal();
});
$('#close-withdrawal').addEventListener('click', () => dialog.close());
$('#filters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  filter = button.dataset.filter;
  $('#filters').querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  renderStatement();
});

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
    $('#merchant-document').textContent = `${cliente.documento.length === 14 ? 'CNPJ' : 'CPF'}: ${maskDocument(cliente.documento)}`;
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
