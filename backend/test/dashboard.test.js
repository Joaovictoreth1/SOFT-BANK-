const assert = require('node:assert/strict');
const test = require('node:test');

test('cobrança Pix gera BR Code demonstrativo e QR SVG determinísticos', async () => {
  const { createPixCharge, pixQrSvg } = await import('../../frontend/js/pix-billing.js');
  const { amount, payload } = createPixCharge('1.000,00', 'Café');
  assert.equal(amount, '1000.00');
  assert.equal(payload, '00020126510014br.gov.bcb.pix0121demo@softbank.invalid0204Cafe52040000530398654071000.005802BR5914SOFT BANK DEMO6009SAO PAULO62070503***630455E6');
  assert.equal(createPixCharge('1000,00', 'Café').payload, payload);
  assert.equal(createPixCharge('1000,00', ' Café ').descricao, 'Café');
  assert.equal(createPixCharge('1000,00').descricao, '');
  const svg = pixQrSvg(payload);
  assert.match(svg, /^<svg .*viewBox="0 0 \d+ \d+"/);
  assert.match(svg, /<path d="M/);
  assert.equal(pixQrSvg(payload), svg);
  assert.notEqual(pixQrSvg(createPixCharge('1,00').payload), svg);
  const noDescription = createPixCharge('0,01').payload;
  assert.match(noDescription, /^00020126430014br\.gov\.bcb\.pix0121demo@softbank\.invalid5204/);
  const longDescription = createPixCharge('999.999.999,99', 'ç'.repeat(70)).payload;
  assert.match(longDescription, new RegExp(`^00020126970014br\\.gov\\.bcb\\.pix0121demo@softbank\\.invalid0250${'c'.repeat(50)}5204`));
  for (const invalid of ['', '0,00', '-1,00', '1,001', '1.000.000.000,00']) {
    assert.throws(() => createPixCharge(invalid), /Informe um valor positivo/);
  }
});

test('distribuição contabiliza apenas vendas não estornadas com valores em centavos', async () => {
  const { salesBreakdown } = await import('../../frontend/js/sales-breakdown.js');
  const sale = (modalidade, valor_bruto, extra) => ({ tipo: 'venda', modalidade, valor_bruto, ...extra });
  const empty = ['Pix', 'Débito', 'Crédito 1x', 'Parcelado']
    .map((label) => ({ label, count: 0, amount: 0, share: 0 }));
  assert.deepEqual(salesBreakdown([]), empty);
  assert.deepEqual(salesBreakdown([
    sale('pix', 0.1), sale('pix', 0.2), sale('debito', 0.7),
    sale('credito_1x', 10, { estornada: 1 }),
    sale('credito_parcelado', -5, { tipo: 'saque', estorno_de_id: 5 }),
    sale('pix', -0.1, { tipo: 'saque' })
  ]), [
    { label: 'Pix', count: 2, amount: 0.3, share: 30 },
    { label: 'Débito', count: 1, amount: 0.7, share: 70 },
    ...empty.slice(2)
  ]);
});
