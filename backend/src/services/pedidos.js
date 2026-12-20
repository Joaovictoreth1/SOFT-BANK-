const bcrypt = require('bcryptjs');
const { randomBytes } = require('node:crypto');
const { obterCliente } = require('./clientes');
const { ApiError } = require('../utils/errors');
const validar = require('../utils/validators');

function gerarProtocolo(db) {
  const data = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const existe = db.prepare('SELECT 1 FROM maquininhas_pedidos WHERE protocolo = ?');
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const protocolo = `SB-${data}-${randomBytes(2).toString('hex').toUpperCase()}`;
    if (!existe.get(protocolo)) return protocolo;
  }
  throw new ApiError(503, 'Não foi possível gerar o protocolo. Tente novamente.');
}

async function criarPedido(db, dados) {
  const nome = validar.texto(dados.nome, 'Nome ou razão social', 3, 120);
  const documento = validar.documento(dados.documento);
  const email = validar.email(dados.email);
  const telefone = validar.telefone(dados.telefone);
  const modelo = validar.modelo(dados.modelo);
  const endereco = validar.texto(dados.endereco, 'Endereço de entrega', 5, 250);
  const senha = validar.senha(dados.senha);
  const hash = await bcrypt.hash(senha, 10);

  return db.transaction(() => {
    const duplicado = db.prepare('SELECT 1 FROM clientes WHERE documento = ? OR email = ?').get(documento, email);
    if (duplicado) throw new ApiError(409, 'Já existe uma conta com este documento ou e-mail.');
    const clienteId = db.prepare(`
      INSERT INTO clientes (nome, documento, email, telefone, endereco, senha_hash)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(nome, documento, email, telefone, endereco, hash).lastInsertRowid;
    return { ...inserirPedido(db, clienteId, modelo, endereco), cliente: obterCliente(db, clienteId) };
  }).immediate();
}

function inserirPedido(db, clienteId, modelo, endereco) {
  const protocolo = gerarProtocolo(db);
  const pedido = db.prepare(`
    INSERT INTO maquininhas_pedidos (cliente_id, protocolo, modelo, endereco_entrega)
    VALUES (?, ?, ?, ?) RETURNING *
  `).get(clienteId, protocolo, modelo, endereco);
  return { protocolo, pedido };
}

function criarPedidoAdicional(db, cliente, dados) {
  const modelo = validar.modelo(dados.modelo);
  const endereco = dados.endereco_entrega === undefined ? cliente.endereco
    : validar.texto(dados.endereco_entrega, 'Endereço de entrega', 5, 250);
  return db.transaction(() => inserirPedido(db, cliente.id, modelo, endereco)).immediate();
}

function listarPedidos(db, clienteId) {
  return db.prepare('SELECT * FROM maquininhas_pedidos WHERE cliente_id = ? ORDER BY created_at DESC, id DESC')
    .all(clienteId);
}

module.exports = { criarPedido, criarPedidoAdicional, listarPedidos };
