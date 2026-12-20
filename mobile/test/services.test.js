import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiBase, apiRequest, defaultApiUrl } from '../src/services/api.js';
import { moneyInput, salePreview } from '../src/services/money.js';
import fees from '../../backend/src/utils/fees.js';

test('URL da API aceita emuladores, rede local e HTTPS; rejeita destinos inválidos', () => {
  assert.equal(defaultApiUrl('android'), process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000');
  assert.equal(defaultApiUrl('ios'), process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000');
  assert.equal(apiBase(' http://192.168.1.10:3000/api/ '), 'http://192.168.1.10:3000');
  assert.equal(apiBase('https://api.example.com'), 'https://api.example.com');
  for (const input of ['', '192.168.1.10', 'http://localhost:65536', 'https://user@example.com', 'https://example.com/admin']) {
    assert.throws(() => apiBase(input), /Informe a URL/);
  }
  assert.throws(() => apiBase('http://example.com'), /Use HTTPS/);
});

test('cliente REST envia JSON e JWT; propaga erros da API, de rede e resposta inválida', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('{"ok":true}', { status: 201 }));
  const base = 'http://localhost:3000';
  const data = { valor_bruto: '1000.00', modalidade: 'pix' };
  assert.deepEqual(await apiRequest(base, '/transacoes', { token: 'demo', method: 'POST', body: data }), { ok: true });
  assert.deepEqual(fetch.mock.calls[0].arguments, [base + '/api/transacoes', {
    method: 'POST', headers: { Accept: 'application/json', Authorization: 'Bearer demo', 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }]);
  fetch.mock.mockImplementation(async () => new Response('{"mensagem":"Sessão inválida"}', { status: 401 }));
  await assert.rejects(apiRequest(base, '/auth/me'), { message: 'Sessão inválida', status: 401 });
  fetch.mock.mockImplementation(async () => new Response('not JSON', { status: 200 }));
  await assert.rejects(apiRequest(base, '/auth/me'), /não retornou dados/);
  fetch.mock.mockImplementation(async () => { throw new TypeError('offline'); });
  await assert.rejects(apiRequest(base, '/auth/me'), /Não foi possível conectar/);
});

test('PDV aceita valores brasileiros e calcula as mesmas taxas do backend', () => {
  for (const [mode, parts] of [['debito', 1], ['credito_1x', 1], ['credito_parcelado', 2], ['credito_parcelado', 12], ['pix', 1]]) {
    const { taxa_percentual, valor_taxa, valor_liquido } = fees.calcularVenda(100001, mode, parts);
    assert.deepEqual(salePreview('1.000,01', mode, parts), {
      amount: '1000.01', rate: taxa_percentual, fee: valor_taxa, net: valor_liquido
    });
  }
  for (const invalid of ['', '0', '1,001', '1.00,20', '-1']) assert.equal(moneyInput(invalid), null);
  assert.equal(salePreview('10', 'credito_parcelado', 13), null);
  assert.equal(salePreview('10', 'pix', 2), null);
});
