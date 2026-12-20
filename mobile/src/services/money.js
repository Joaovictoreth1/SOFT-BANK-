export const modes = [
  ['debito', 'Débito'], ['credito_1x', 'Crédito 1x'], ['credito_parcelado', 'Parcelado'], ['pix', 'Pix']
];
const rates = { debito: 99, credito_1x: 249, credito_parcelado: 249, pix: 0 };
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export const formatBRL = (value) => brl.format(value);
export const formatPercent = (value) => `${percent.format(value)}%`;
export const formatDate = (iso) => date.format(new Date(iso));
export const modeLabel = (mode) => modes.find(([value]) => value === mode)?.[1] ?? mode;

export function moneyInput(value) {
  const input = String(value).trim();
  const grouped = /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(input);
  const raw = (grouped ? input.replaceAll('.', '') : input).replace(',', '.');
  return /^\d{1,9}(?:\.\d{1,2})?$/.test(raw) && Number(raw) > 0 ? raw : null;
}

export function salePreview(value, mode, parts) {
  const amount = moneyInput(value);
  if (!amount || !Object.hasOwn(rates, mode) || !Number.isInteger(parts) ||
      (mode === 'credito_parcelado' ? parts < 2 || parts > 12 : parts !== 1)) return null;
  const gross = Math.round(Number(amount) * 100);
  const rate = rates[mode] + (parts - 1) * 90;
  const fee = Math.round(gross * rate / 10000);
  return { amount, rate: rate / 100, fee: fee / 100, net: (gross - fee) / 100 };
}
