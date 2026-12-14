import { formatBRL, formatDateTime, formatPercent } from './api.js';

const modes = { debito: 'Débito', credito_1x: 'Crédito 1x', credito_parcelado: 'Crédito parcelado', pix: 'Pix' };

export function describeMovement(item) {
  return {
    type: item.tipo === 'saque' ? 'Saque' : 'Venda',
    mode: modes[item.modalidade] + (item.parcelas > 1 ? ` · ${item.parcelas}x` : ''),
    date: formatDateTime(item.created_at),
    gross: formatBRL(item.valor_bruto),
    fee: `${formatPercent(item.taxa_percentual)} · ${formatBRL(item.valor_taxa)}`,
    net: formatBRL(item.valor_liquido),
    id: `#${item.id}`
  };
}

function searchable(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function filterStatement(transactions, filter, search) {
  const query = searchable(search);
  return transactions.flatMap((item) => {
    const matchesType = filter === 'todas' || (filter === 'saque' ? item.tipo === 'saque'
      : item.tipo === 'venda' && item.modalidade === filter);
    if (!matchesType) return [];
    const detail = describeMovement(item);
    const ungroupedAmounts = [detail.gross, formatBRL(item.valor_taxa), detail.net]
      .map((amount) => amount.replaceAll('.', ''));
    const content = [...Object.values(detail), item.bandeira, item.descricao, ...ungroupedAmounts].join(' ');
    return !query || searchable(content).includes(query) ? [{ item, detail }] : [];
  });
}
