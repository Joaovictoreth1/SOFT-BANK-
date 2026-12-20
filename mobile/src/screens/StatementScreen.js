import { createElement as h, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { formatBRL, formatDate, formatPercent, modeLabel, modes } from '../services/money.js';
import { Button, Choices, Detail, ErrorText, Panel, Screen, Sheet, Title, Txt, layout, useAction } from '../ui.js';

const filters = [['all', 'Todas'], ...modes, ['saque', 'Saques'], ['estorno', 'Estornos']];

function entryType(entry) {
  if (entry.estorno_de_id) return 'Estorno';
  if (entry.tipo === 'saque') return 'Saque Pix';
  return entry.estornada ? 'Venda estornada' : 'Venda';
}

function matches(entry, filter) {
  if (filter === 'all') return true;
  if (filter === 'estorno') return Boolean(entry.estorno_de_id);
  if (filter === 'saque') return entry.tipo === 'saque' && !entry.estorno_de_id;
  return entry.tipo === 'venda' && entry.modalidade === filter;
}

export default function StatementScreen({ transactions, refresh, refreshing, mutate, notify }) {
  const [filter, setFilter] = useState('all');
  const [receipt, setReceipt] = useState(null);
  const { busy, error, clear, run } = useAction();
  const entries = transactions.filter((entry) => matches(entry, filter));
  const item = receipt && (transactions.find(({ id }) => id === receipt.id) ?? receipt);

  function refund() {
    Alert.alert('Estornar venda?', `${formatBRL(item.valor_liquido)} será debitado do saldo.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Estornar', style: 'destructive', onPress: () => run(async () => {
        await mutate(`/transacoes/${item.id}/estornar`);
        setReceipt(null);
        notify('Venda estornada.');
      }) }
    ]);
  }

  return h(View, { style: { flex: 1 } },
    h(Screen, { onRefresh: refresh, refreshing },
      h(Title, { eyebrow: 'MOVIMENTAÇÕES' }, 'Extrato'),
      h(Panel, null, h(Choices, { label: 'Filtrar por modalidade', value: filter, options: filters, onChange: setFilter })),
      entries.length ? entries.map((entry) => h(Pressable, {
        key: entry.id, accessibilityRole: 'button', accessibilityLabel: `Abrir comprovante #${entry.id}, ${entryType(entry)}`,
        onPress: () => { clear(); setReceipt(entry); },
        style: ({ pressed }) => ({ opacity: pressed ? 0.72 : 1 })
      }, h(Panel, null,
        h(View, { style: layout.between },
          h(Txt, { kind: 'heading', style: layout.grow }, entryType(entry)),
          h(Txt, { kind: entry.tipo === 'saque' ? 'muted' : 'accent' }, formatBRL(entry.valor_liquido))),
        h(Txt, { kind: 'muted' }, `${modeLabel(entry.modalidade)} · ${formatDate(entry.created_at)}`))))
        : h(Panel, null, h(Txt, { kind: 'muted' }, 'Nenhuma movimentação neste filtro.'))),
    item && h(Sheet, { visible: true, onClose: () => { if (!busy) setReceipt(null); } },
      h(Title, { eyebrow: `SOFT BANK · #${item.id}` }, 'Comprovante de transação'),
      h(Panel, null,
        h(Detail, { label: 'Tipo', value: entryType(item) }),
        h(Detail, { label: 'Data e hora', value: formatDate(item.created_at) }),
        h(Detail, { label: 'Modalidade', value: modeLabel(item.modalidade) + (item.parcelas > 1 ? ` · ${item.parcelas}x` : '') }),
        h(Detail, { label: 'Bandeira', value: item.bandeira }),
        h(Detail, { label: 'Valor bruto', value: formatBRL(item.valor_bruto) }),
        h(Detail, { label: 'Taxa', value: `${formatBRL(item.valor_taxa)} · ${formatPercent(item.taxa_percentual)}` }),
        h(Detail, { label: 'Valor líquido', value: formatBRL(item.valor_liquido) }),
        h(Detail, { label: 'Descrição', value: item.descricao }),
        h(ErrorText, null, error),
        h(View, { style: layout.wrap },
          h(Button, { label: 'Fechar', onPress: () => setReceipt(null), disabled: busy }),
          item.tipo === 'venda' && !item.estornada && h(Button, {
            label: busy ? 'Estornando…' : 'Estornar venda', onPress: refund, danger: true, disabled: busy
          }))),
      h(Txt, { kind: 'muted' }, 'Comprovante demonstrativo, sem valor financeiro.')));
}
