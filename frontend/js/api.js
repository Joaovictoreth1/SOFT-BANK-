const TOKEN_KEY = 'soft-bank-token';
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 2 });
const rates = { debito: 99, credito_1x: 249, credito_parcelado: 249, pix: 0 };

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);
export const formatBRL = (value) => brl.format(value);
export const formatDateTime = (iso) => dateTime.format(new Date(iso));
export const formatPercent = (value) => percent.format(value / 100);

export async function apiRequest(path, { auth = true, body, headers, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  const token = auth ? getToken() : null;
  if (token) requestHeaders.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) requestHeaders.set('Content-Type', 'application/json');
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Tente novamente.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token && token === getToken()) clearToken();
    throw Object.assign(new Error(result.mensagem || 'Não foi possível concluir a solicitação.'), { status: response.status });
  }
  return result;
}

export function showToast(message, type = 'success') {
  let container = document.querySelector('#toasts');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toasts';
    document.body.append(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast glass-panel ${type === 'error' ? 'toast-error' : ''}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  container.append(toast);
  toast.textContent = message;
  setTimeout(() => {
    toast.classList.add('toast-out');
    setTimeout(() => toast.remove(), 200);
  }, 4800);
}

export function maskDocument(value) {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  return digits.length <= 11
    ? digits.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2')
    : digits.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{2}\.\d{3}\.\d{3})(\d)/, '$1/$2').replace(/(\/\d{4})(\d)/, '$1-$2');
}

export function validDocument(value) {
  const digits = value.trim().replace(/[.\/-]/g, '');
  return /^(\d{11}|\d{14})$/.test(digits) && !/^(\d)\1+$/.test(digits);
}

export function maskPhone(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 2) return `(${digits}`;
  const end = digits.slice(2);
  const split = digits.length === 11 ? 5 : 4;
  return `(${digits.slice(0, 2)}) ${end.slice(0, split)}${end.length > split ? '-' + end.slice(split) : ''}`;
}

export function moneyInput(value) {
  const input = String(value).trim();
  const grouped = /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(input);
  const raw = (grouped ? input.replaceAll('.', '') : input).replace(',', '.');
  return /^\d{1,9}(?:\.\d{1,2})?$/.test(raw) && Number(raw) > 0 ? raw : null;
}

export function calculateFee(value, modality, installments = 1) {
  const amount = moneyInput(value);
  const count = Number(installments);
  if (!amount || !Object.hasOwn(rates, modality) || !Number.isInteger(count) ||
      (modality === 'credito_parcelado' ? count < 2 || count > 12 : count !== 1)) return null;
  const cents = Math.round(Number(amount) * 100);
  const rate = rates[modality] + (count - 1) * 90;
  const fee = Math.round(cents * rate / 10000);
  return { gross: cents / 100, rate: rate / 100, fee: fee / 100, net: (cents - fee) / 100 };
}

export function setupInstallments(form) {
  const { modalidade, parcelas } = form.elements;
  const field = form.querySelector('[data-installments]');
  for (let count = 2; count <= 12; count++) parcelas.add(new Option(`${count}x`, count));
  return () => {
    field.hidden = modalidade.value !== 'credito_parcelado';
    parcelas.disabled = field.hidden;
    return field.hidden ? 1 : Number(parcelas.value);
  };
}
