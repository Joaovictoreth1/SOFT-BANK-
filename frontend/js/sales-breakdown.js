const modalities = [
  ['pix', 'Pix'],
  ['debito', 'Débito'],
  ['credito_1x', 'Crédito 1x'],
  ['credito_parcelado', 'Parcelado']
];

export function salesBreakdown(transactions) {
  const groups = new Map(modalities.map(([mode, label]) => [mode, { label, cents: 0, count: 0 }]));
  let total = 0;
  for (const item of transactions) {
    const group = groups.get(item.modalidade);
    if (item.tipo !== 'venda' || item.estornada || !group) continue;
    const cents = Math.round(item.valor_bruto * 100);
    group.count++;
    group.cents += cents;
    total += cents;
  }
  return [...groups.values()].map(({ label, cents, count }) => ({
    label, count, amount: cents / 100, share: total ? cents / total * 100 : 0
  }));
}
