const assert = require('node:assert/strict');
const { test } = require('node:test');

const entries = [
  { id: 1, tipo: 'venda', modalidade: 'credito_parcelado', parcelas: 2, bandeira: 'Elo',
    valor_bruto: 1000, taxa_percentual: 3.39, valor_taxa: 33.9, valor_liquido: 966.1,
    descricao: 'Venda', created_at: '2025-01-01T12:00:00Z' },
  { id: 2, tipo: 'saque', modalidade: 'pix', parcelas: 1, bandeira: 'Pix',
    valor_bruto: -50, taxa_percentual: 0, valor_taxa: 0, valor_liquido: -50,
    descricao: 'Repasse diário', created_at: '2025-01-02T12:00:00Z' }
];

test('extrato cruza busca normalizada com filtros e produz dados do comprovante', async () => {
  const { filterStatement } = await import('../../frontend/js/statement.js');
  const [sale] = filterStatement(entries, 'credito_parcelado', ' CREDITO ');
  assert.equal(sale.item.id, 1);
  assert.equal(sale.detail.id, '#1');
  assert.equal(sale.detail.mode, 'Crédito parcelado · 2x');
  assert.equal(filterStatement(entries, 'todas', 'R$ 1.000,00').length, 1);
  for (const query of ['1000,00', '1.000,00', 'R$ 1000,00']) {
    assert.deepEqual(filterStatement(entries, 'todas', query).map(({ item }) => item.id), [1]);
  }
  assert.equal(filterStatement(entries, 'saque', 'repasse diario').length, 1);
  assert.deepEqual(filterStatement(entries, 'pix', 'repasse'), []);
  assert.deepEqual(filterStatement(entries, 'todas', 'inexistente'), []);
  assert.deepEqual(filterStatement([], 'todas', ''), []);
});
