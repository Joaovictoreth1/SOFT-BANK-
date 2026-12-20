const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { randomBytes } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { openDatabase } = require('../src/config/database');
const { seedDatabase } = require('../src/seed');

const conta = {
  nome: 'Comércio Exemplo',
  documento: '123.456.789-09',
  email: 'exemplo@example.com',
  telefone: '(11) 91234-1234',
  modelo: 'Soft Bank Mini',
  endereco: 'Rua Exemplo, 123',
  senha: 'senha-de-teste'
};

async function fixture(t) {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  assert.equal(seedDatabase(db), true);
  assert.equal(seedDatabase(db), false);
  const app = createApp({ db, jwtSecret: randomBytes(32).toString('hex') });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    db,
    async request(method, path, status, { token, data, raw } = {}) {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (raw !== undefined || data !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(`${base}/api${path}`, {
        method,
        headers,
        body: raw ?? (data === undefined ? undefined : JSON.stringify(data))
      });
      const body = await response.json();
      assert.equal(response.status, status, `${method} /api${path}: ${JSON.stringify(body)}`);
      if (status >= 400) assert.equal(typeof body.mensagem, 'string');
      return body;
    }
  };
}

test('GET /health, POST /auth/login e GET /auth/me: saúde, e-mail, CNPJ e erros de sessão', async (t) => {
  const { request } = await fixture(t);
  assert.deepEqual(await request('GET', '/health', 200), { status: 'ok' });
  const email = await request('POST', '/auth/login', 200, {
    data: { identificador: ' LOJA@SOFTBANK.COM.BR ', senha: '123456' }
  });
  const cnpj = await request('POST', '/auth/login', 200, {
    data: { identificador: '12.345.678/0001-90', senha: '123456' }
  });
  assert.match(email.token, /^[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.equal(cnpj.cliente.id, email.cliente.id);
  assert.ok(!Object.hasOwn(email.cliente, 'senha_hash'));
  await request('POST', '/auth/login', 401, { data: { identificador: email.cliente.email, senha: 'senha-errada' } });
  await request('POST', '/auth/login', 401, { data: {} });
  await request('POST', '/auth/login', 400, { raw: '{' });
  await request('GET', '/auth/me', 401);
  await request('GET', '/auth/me', 401, { token: 'invalido' });
  assert.deepEqual(await request('GET', '/auth/me', 200, { token: email.token }), { cliente: email.cliente });
  await request('GET', '/inexistente', 404);
});

test('POST/GET /pedidos: protocolo, bcrypt, documento inválido, duplicidade e isolamento', async (t) => {
  const { db, request } = await fixture(t);
  await request('POST', '/pedidos', 400, { data: {} });
  await request('POST', '/pedidos', 400, { data: { ...conta, documento: 'abc12345678909' } });
  await request('POST', '/pedidos', 400, { data: { ...conta, modelo: 'Outro' } });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM clientes').get().n, 1);
  const { pedido, cliente, token, protocolo } = await request('POST', '/pedidos', 201, { data: conta });
  assert.match(protocolo, /^SB-\d{8}-[\dA-F]{4}$/);
  assert.equal(pedido.protocolo, protocolo);
  assert.equal(pedido.status, 'Pedido confirmado');
  assert.equal(cliente.documento, '12345678909');
  assert.equal(cliente.saldo, 0);
  assert.ok(!Object.hasOwn(cliente, 'senha_hash'));
  const { senha_hash: hash } = db.prepare('SELECT senha_hash FROM clientes WHERE id = ?').get(cliente.id);
  assert.ok(await bcrypt.compare(conta.senha, hash));
  await request('POST', '/pedidos', 409, { data: conta });
  await request('GET', '/pedidos', 401);
  assert.deepEqual(await request('GET', '/pedidos', 200, { token }), { pedidos: [pedido] });
  const demo = await request('POST', '/auth/login', 200, {
    data: { identificador: 'loja@softbank.com.br', senha: '123456' }
  });
  const seeded = await request('GET', '/pedidos', 200, { token: demo.token });
  assert.deepEqual(seeded.pedidos.map(({ modelo, status }) => [modelo, status]), [
    ['Soft Bank Mini', 'Em trânsito'], ['Soft Bank Pro', 'Entregue']
  ]);
  await request('POST', '/transacoes', 400, {
    token,
    data: { valor_bruto: 10, modalidade: 'pix', maquininha_id: seeded.pedidos[0].id }
  });
});

test('POST/GET /transacoes: extrato vazio, quatro taxas, filtro e saldo atualizado', async (t) => {
  const { request } = await fixture(t);
  const { token } = await request('POST', '/pedidos', 201, { data: conta });
  await request('GET', '/transacoes', 401);
  await request('POST', '/transacoes', 401, { data: {} });
  const vazio = await request('GET', '/transacoes', 200, { token });
  assert.deepEqual(vazio, {
    transacoes: [],
    resumo: { total_bruto: 0, total_taxas: 0, total_liquido: 0, total_saques: 0, saldo_atual: 0 }
  });
  await request('POST', '/transacoes', 400, { token, data: {} });
  await request('POST', '/transacoes', 400, { token, data: { valor_bruto: 0, modalidade: 'pix' } });
  await request('POST', '/transacoes', 400, { token, data: { valor_bruto: '1.095', modalidade: 'pix' } });
  await request('POST', '/transacoes', 400, { token, data: { valor_bruto: 1, modalidade: 'pix', bandeira: 'Visa' } });
  await request('POST', '/transacoes', 400, {
    token,
    data: { valor_bruto: 100, modalidade: 'credito_parcelado', bandeira: 'Elo', parcelas: 13 }
  });
  const modalidades = [
    ['debito', 'Visa', 1, 0.99, 99.01],
    ['credito_1x', 'Mastercard', 1, 2.49, 97.51],
    ['credito_parcelado', 'Elo', 12, 12.39, 87.61],
    ['pix', 'Pix', 1, 0, 100]
  ];
  for (const [modalidade, bandeira, parcelas, taxa, liquido] of modalidades) {
    const { transacao } = await request('POST', '/transacoes', 201, {
      token, data: { valor_bruto: '100.00', modalidade, bandeira, parcelas }
    });
    assert.equal(transacao.taxa_percentual, taxa);
    assert.equal(transacao.valor_taxa, taxa);
    assert.equal(transacao.valor_liquido, liquido);
    assert.match(transacao.created_at, /^\d{4}-\d{2}-\d{2}T.*Z$/);
  }
  await request('GET', '/transacoes?modalidade=outro', 400, { token });
  const filtrado = await request('GET', '/transacoes?modalidade=pix', 200, { token });
  assert.equal(filtrado.transacoes.length, 1);
  assert.equal(filtrado.transacoes[0].modalidade, 'pix');
  const extrato = await request('GET', '/transacoes', 200, { token });
  assert.equal(extrato.transacoes.length, 4);
  assert.deepEqual(extrato.resumo, {
    total_bruto: 400, total_taxas: 15.87, total_liquido: 384.13, total_saques: 0, saldo_atual: 384.13
  });
  assert.deepEqual(filtrado.resumo, extrato.resumo);
  assert.equal((await request('GET', '/auth/me', 200, { token })).cliente.saldo, 384.13);
});

test('POST /transacoes: valida e persiste a descrição opcional da venda', async (t) => {
  const { request } = await fixture(t);
  const { token } = await request('POST', '/pedidos', 201, { data: conta });
  const venda = { valor_bruto: '1000.00', modalidade: 'pix', bandeira: 'Pix' };
  const limite = 'a'.repeat(140);
  for (const descricao of [`${limite}a`, 123, null]) {
    const error = await request('POST', '/transacoes', 400, { token, data: { ...venda, descricao } });
    assert.match(error.mensagem, /Descrição/);
  }

  const casos = [
    [venda, 'Venda no PDV virtual'],
    [{ ...venda, descricao: '' }, 'Venda no PDV virtual'],
    [{ ...venda, descricao: ' \t ' }, 'Venda no PDV virtual'],
    [{ ...venda, descricao: '  Café e pão  ' }, 'Café e pão'],
    [{ ...venda, descricao: ` ${limite} ` }, limite]
  ];
  const descricoesPorId = new Map();
  for (const [data, esperado] of casos) {
    const { transacao } = await request('POST', '/transacoes', 201, { token, data });
    assert.equal(transacao.descricao, esperado);
    descricoesPorId.set(transacao.id, esperado);
  }
  const { transacoes } = await request('GET', '/transacoes', 200, { token });
  assert.deepEqual(new Map(transacoes.map(({ id, descricao }) => [id, descricao])), descricoesPorId);
});

test('POST/GET /saques: seed com dez movimentos, chave inválida, saldo insuficiente e débito exato', async (t) => {
  const { request } = await fixture(t);
  const nova = await request('POST', '/pedidos', 201, { data: conta });
  assert.deepEqual(await request('GET', '/saques', 200, { token: nova.token }), { saques: [] });
  const { token, cliente } = await request('POST', '/auth/login', 200, {
    data: { identificador: 'loja@softbank.com.br', senha: '123456' }
  });
  const extrato = await request('GET', '/transacoes', 200, { token });
  assert.equal(extrato.transacoes.length, 10);
  assert.equal(extrato.transacoes.filter(({ tipo }) => tipo === 'saque').length, 1);
  assert.equal(extrato.transacoes.reduce((acc, item) => acc + Math.round(item.valor_liquido * 100), 0),
    Math.round(cliente.saldo * 100));
  await request('GET', '/saques', 401);
  await request('POST', '/saques', 401, { data: {} });
  await request('POST', '/saques', 400, { token, data: {} });
  await request('POST', '/saques', 400, { token, data: { valor: 1, chave_pix: 'inválida', tipo_chave: 'email' } });
  await request('POST', '/saques', 400, { token, data: { valor: 1, chave_pix: 'destino@example.com', descricao: 'a'.repeat(141) } });
  await request('POST', '/saques', 422, { token, data: { valor: 100000, chave_pix: 'destino@example.com' } });
  assert.deepEqual(await request('GET', '/transacoes', 200, { token }), extrato);
  const { saque, transacao, saldo_atual } = await request('POST', '/saques', 201, {
    token, data: { valor: cliente.saldo, chave_pix: 'destino@example.com', descricao: ' Repasse diário ' }
  });
  assert.equal(saldo_atual, 0);
  assert.equal(transacao.valor_liquido, -cliente.saldo);
  assert.equal(transacao.descricao, 'Repasse diário');
  assert.equal(extrato.transacoes.find(({ tipo }) => tipo === 'saque').descricao, 'Transferência Pix simulada');
  assert.equal(saque.transacao_id, transacao.id);
  assert.equal(saque.tipo_chave, 'email');
  assert.equal((await request('GET', '/auth/me', 200, { token })).cliente.saldo, 0);
  const { saques } = await request('GET', '/saques', 200, { token });
  assert.equal(saques.length, 2);
  assert.deepEqual(saques[0], saque);
});

test('POST /transacoes/:id/estornar: estorna o líquido uma vez e só na conta da venda', async (t) => {
  const { request } = await fixture(t);
  const { token } = await request('POST', '/pedidos', 201, { data: conta });
  const demo = await request('POST', '/auth/login', 200, {
    data: { identificador: 'loja@softbank.com.br', senha: '123456' }
  });
  const { transacao } = await request('POST', '/transacoes', 201, {
    token, data: { valor_bruto: 100, modalidade: 'debito', bandeira: 'Visa' }
  });
  const path = `/transacoes/${transacao.id}/estornar`;
  await request('POST', path, 401);
  await request('POST', path, 404, { token: demo.token });
  await request('POST', '/transacoes/abc/estornar', 400, { token });
  const result = await request('POST', path, 201, { token });
  assert.equal(result.venda.estornada, 1);
  assert.equal(result.estorno.estorno_de_id, transacao.id);
  assert.equal(result.estorno.valor_bruto, -99.01);
  assert.equal(result.estorno.valor_liquido, -99.01);
  assert.equal(result.saldo_atual, 0);
  await request('POST', path, 409, { token });
  await request('POST', `/transacoes/${result.estorno.id}/estornar`, 422, { token });
  const { transacoes, resumo } = await request('GET', '/transacoes', 200, { token });
  assert.deepEqual(transacoes.map(({ id, estornada }) => [id, estornada]), [[result.estorno.id, 0], [transacao.id, 1]]);
  assert.deepEqual(resumo, { total_bruto: 0, total_taxas: 0, total_liquido: 0, total_saques: 0, saldo_atual: 0 });
  assert.deepEqual(resumo, result.resumo);
  assert.deepEqual(await request('GET', '/saques', 200, { token }), { saques: [] });
});

test('POST /transacoes/:id/estornar: saldo insuficiente não altera venda, extrato nem saldo', async (t) => {
  const { request } = await fixture(t);
  const { token } = await request('POST', '/pedidos', 201, { data: conta });
  const { transacao } = await request('POST', '/transacoes', 201, {
    token, data: { valor_bruto: 100, modalidade: 'pix' }
  });
  await request('POST', '/saques', 201, { token, data: { valor: 1, chave_pix: 'destino@example.com' } });
  const before = await request('GET', '/transacoes', 200, { token });
  const error = await request('POST', `/transacoes/${transacao.id}/estornar`, 422, { token });
  assert.match(error.mensagem, /Saldo insuficiente/);
  assert.deepEqual(await request('GET', '/transacoes', 200, { token }), before);
});

test('POST /pedidos/adicional: mantém a conta, valida o modelo e aceita endereço padrão ou alternativo', async (t) => {
  const { request, db } = await fixture(t);
  const { token, cliente } = await request('POST', '/pedidos', 201, { data: conta });
  const path = '/pedidos/adicional';
  await request('POST', path, 401, { data: { modelo: 'Soft Bank Pro' } });
  await request('POST', path, 400, { token, data: { modelo: 'Outro modelo' } });
  await request('POST', path, 400, { token, data: { modelo: 'Soft Bank Pro', endereco_entrega: '' } });
  const standard = await request('POST', path, 201, { token, data: { modelo: 'Soft Bank Pro', cliente_id: 1 } });
  const alternate = await request('POST', path, 201, {
    token, data: { modelo: 'Soft Bank Mini', endereco_entrega: 'Rua Alternativa, 123' }
  });
  assert.match(standard.protocolo, /^SB-\d{8}-[\dA-F]{4}$/);
  assert.notEqual(standard.protocolo, alternate.protocolo);
  assert.equal(standard.pedido.cliente_id, cliente.id);
  assert.equal(standard.pedido.endereco_entrega, conta.endereco);
  assert.equal(alternate.pedido.endereco_entrega, 'Rua Alternativa, 123');
  assert.equal(alternate.pedido.status, 'Pedido confirmado');
  const { pedidos } = await request('GET', '/pedidos', 200, { token });
  assert.equal(pedidos.length, 3);
  assert.deepEqual(pedidos.slice(0, 2), [alternate.pedido, standard.pedido]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM clientes').get().n, 2);
});
