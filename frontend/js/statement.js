import { formatBRL, formatDateTime, formatPercent } from './api.js';

const modes = { debito: 'Débito', credito_1x: 'Crédito 1x', credito_parcelado: 'Crédito parcelado', pix: 'Pix' };

export function describeMovement(item) {
  return {
    type: item.estorno_de_id ? 'Estorno' : item.tipo === 'saque' ? 'Saque' : 'Venda',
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
    const matchesType = filter === 'todas'
      || (filter === 'estorno' && Boolean(item.estorno_de_id))
      || (filter === 'saque' && item.tipo === 'saque' && !item.estorno_de_id)
      || (item.tipo === 'venda' && item.modalidade === filter);
    if (!matchesType) return [];
    const detail = describeMovement(item);
    const ungroupedAmounts = [detail.gross, formatBRL(item.valor_taxa), detail.net]
      .map((amount) => amount.replaceAll('.', ''));
    const content = [...Object.values(detail), item.bandeira, item.descricao, item.estornada ? 'Estornada' : '', ...ungroupedAmounts].join(' ');
    return !query || searchable(content).includes(query) ? [{ item, detail }] : [];
  });
}

const decimal = new Intl.NumberFormat('pt-BR', { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 });

function csvCell(value) {
  return /[;"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

export function statementCsv(rows) {
  const header = 'Data/Hora;Tipo;Modalidade;Bandeira;Valor Bruto;Taxa;Valor Líquido;Descrição';
  const lines = rows.map(({ item, detail }) => {
    const description = item.descricao ?? '';
    const safeDescription = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(description) ? "'" + description : description;
    return [detail.date, item.estornada ? 'Venda estornada' : detail.type, detail.mode, item.bandeira,
      decimal.format(item.valor_bruto), decimal.format(item.valor_taxa), decimal.format(item.valor_liquido), safeDescription]
      .map(csvCell).join(';');
  });
  return '\uFEFF' + [header, ...lines].join('\r\n') + '\r\n';
}
