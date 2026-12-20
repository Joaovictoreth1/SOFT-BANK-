const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { calcularVenda } = require('../src/utils/fees');

const source = readFileSync(resolve(__dirname, '../../frontend/js/api.js'));
const helpers = import(`data:text/javascript;base64,${source.toString('base64')}`);

test('prévia do frontend coincide com as taxas do backend, inclusive o arredondamento', async () => {
  const { calculateFee } = await helpers;
  for (const [mode, installments] of [['debito', 1], ['credito_1x', 1], ['credito_parcelado', 2], ['credito_parcelado', 12], ['pix', 1]]) {
    for (const [amount, cents] of [['0,01', 1], ['50,00', 5000], ['123.45', 12345]]) {
      const expected = calcularVenda(cents, mode, installments);
      assert.deepEqual(calculateFee(amount, mode, installments), {
        gross: expected.valor_bruto, rate: expected.taxa_percentual,
        fee: expected.valor_taxa, net: expected.valor_liquido
      });
    }
  }
  assert.equal(calculateFee('', 'pix'), null);
  assert.equal(calculateFee('0,00', 'pix'), null);
  assert.equal(calculateFee('1.005', 'pix'), null);
  assert.equal(calculateFee('100', 'credito_parcelado', 13), null);
  assert.equal(calculateFee('100', 'inválida'), null);
});

test('valores monetários aceitam milhares brasileiros sem aceitar agrupamentos inválidos', async () => {
  const { moneyInput, calculateFee } = await helpers;
  for (const [value, expected] of [['1.000,00', '1000.00'], ['10.500,50', '10500.50'], ['1000,00', '1000.00'], ['1000.00', '1000.00'], ['1.234.567,89', '1234567.89']]) {
    assert.equal(moneyInput(value), expected);
    assert.equal(calculateFee(value, 'pix').net, Number(expected));
  }
  for (const value of ['', '1.00,00', '1,000.00', '0.000,00', '1.000.000.000,00']) {
    assert.equal(moneyInput(value), null);
  }
});

test('máscaras de CPF, CNPJ e telefone aceitam entrada parcial e validam documentos completos', async () => {
  const { maskDocument, validDocument, maskPhone } = await helpers;
  assert.equal(maskDocument('12345678909'), '123.456.789-09');
  assert.equal(maskDocument('12345678000190'), '12.345.678/0001-90');
  assert.equal(maskDocument('12345'), '123.45');
  assert.equal(maskDocument(''), '');
  assert.equal(maskPhone('11912341234'), '(11) 91234-1234');
  assert.equal(maskPhone('1131231234'), '(11) 3123-1234');
  assert.equal(maskPhone(''), '');
  assert.equal(validDocument('123.456.789-09'), true);
  assert.equal(validDocument('12.345.678/0001-90'), true);
  assert.equal(validDocument('111.111.111-11'), false);
  assert.equal(validDocument('123'), false);
});
