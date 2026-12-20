import { createElement as h } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatBRL, formatDate, modeLabel } from '../services/money.js';
import { colors } from '../theme.js';
import { Button, Detail, Panel, Screen, Title, Txt, layout } from '../ui.js';

const styles = StyleSheet.create({
  balance: { fontSize: 34, fontWeight: '800', color: colors.accent },
  card: { backgroundColor: colors.surfaceLight, borderColor: '#587159', minHeight: 170, justifyContent: 'space-between' },
  number: { fontSize: 22, letterSpacing: 2, fontWeight: '800' },
  chip: { color: '#d8d5a0', fontSize: 23 },
  eye: { width: 18, height: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderRadius: 10 },
  pupil: { width: 5, height: 5, borderRadius: 3 },
  slash: { position: 'absolute', width: 20, height: 1.5, transform: [{ rotate: '-40deg' }] }
});

function Eye({ hidden }) {
  const color = hidden ? colors.background : colors.text;
  return h(View, { importantForAccessibility: 'no', style: [styles.eye, { borderColor: color }] },
    h(View, { style: [styles.pupil, { backgroundColor: color }] }),
    hidden && h(View, { style: [styles.slash, { backgroundColor: color }] }));
}

export default function DashboardScreen({ account, summary, transactions, navigate, refresh, refreshing, hidden, toggleBalance }) {
  const totals = [
    ['total_bruto', 'Total vendido bruto'], ['total_taxas', 'Total em taxas'],
    ['total_liquido', 'Total líquido'], ['total_saques', 'Total em saques']
  ];
  return h(Screen, { onRefresh: refresh, refreshing },
    h(Title, { eyebrow: 'VISÃO GERAL' }, account ? `Olá, ${account.nome}` : 'Sua conta'),
    h(Panel, null,
      h(View, { style: layout.between },
        h(Txt, { kind: 'heading', style: layout.grow }, 'Saldo disponível'),
        h(Button, { label: hidden ? 'Mostrar saldo' : 'Ocultar saldo', onPress: toggleBalance, selected: hidden, icon: h(Eye, { hidden }) })),
      h(Txt, { style: styles.balance }, hidden ? 'R$ •••••' : summary ? formatBRL(summary.saldo_atual) : '—'),
      h(Txt, { kind: 'muted' }, 'Atualizado após cada movimentação.'),
      h(View, { style: layout.wrap },
        h(Button, { label: 'Nova Venda', primary: true, onPress: () => navigate('pdv') }),
        h(Button, { label: 'Enviar Pix', onPress: () => navigate('pix') }),
        h(Button, { label: 'Extrato', onPress: () => navigate('statement') }))),
    h(Panel, { style: styles.card },
      h(View, { style: layout.between }, h(Txt, { kind: 'heading' }, 'Soft Bank'), h(Txt, { kind: 'accent' }, 'BLACK')),
      h(Txt, { style: styles.chip, accessibilityElementsHidden: true, importantForAccessibility: 'no' }, '▤'),
      h(Txt, { style: styles.number, accessibilityLabel: 'Cartão demonstrativo com final 8910' }, '4532 •••• •••• 8910'),
      h(View, { style: layout.between },
        h(Txt, { kind: 'muted', style: layout.grow }, account?.nome ?? 'Cartão demonstrativo'),
        h(Txt, { kind: 'muted' }, '12/29'))),
    h(Panel, null,
      h(Txt, { kind: 'heading' }, 'Indicadores'),
      totals.map(([key, label]) => h(Detail, { key, label, value: summary ? formatBRL(summary[key]) : '—' }))),
    h(Panel, null,
      h(View, { style: layout.between },
        h(Txt, { kind: 'heading', style: layout.grow }, 'Movimentações recentes'),
        h(Button, { label: 'Ver todas', onPress: () => navigate('statement') })),
      transactions.length ? transactions.slice(0, 4).map((entry) =>
        h(Detail, { key: entry.id,
          label: `${entry.estorno_de_id ? 'Estorno' : entry.tipo === 'saque' ? 'Saque Pix' : modeLabel(entry.modalidade)} · ${formatDate(entry.created_at)}`,
          value: formatBRL(entry.valor_liquido) }))
        : h(Txt, { kind: 'muted' }, 'Nenhuma movimentação cadastrada.')));
}
