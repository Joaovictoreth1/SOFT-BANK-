const { ApiError } = require('../utils/errors');
const { calcularVenda, validarModalidade } = require('../utils/fees');
const { bandeira, texto, valorEmCentavos } = require('../utils/validators');

function obterSaldoEmCentavos(db, clienteId) {
  const { saldo } = db.prepare('SELECT saldo FROM clientes WHERE id = ?').get(clienteId);
  return Math.round(saldo * 100);
}

function atualizarSaldo(db, clienteId, centavos) {
  const saldo = centavos / 100;
  db.prepare('UPDATE clientes SET saldo = ? WHERE id = ?').run(saldo, clienteId);
  return saldo;
}

function inserirTransacao(db, transacao) {
  return db.prepare(`
    INSERT INTO transacoes (
      cliente_id, maquininha_id, tipo, modalidade, bandeira, parcelas,
      valor_bruto, taxa_percentual, valor_taxa, valor_liquido, descricao, estorno_de_id
    ) VALUES (
      @cliente_id, @maquininha_id, @tipo, @modalidade, @bandeira, @parcelas,
      @valor_bruto, @taxa_percentual, @valor_taxa, @valor_liquido, @descricao, @estorno_de_id
    ) RETURNING *
  `).get({ estorno_de_id: null, ...transacao });
}

function criarVenda(db, clienteId, dados) {
  const { modalidade, maquininha_id: maquininhaId = null } = dados;
  const valores = calcularVenda(valorEmCentavos(dados.valor_bruto), modalidade, dados.parcelas);
  const marca = bandeira(dados.bandeira, modalidade);
  const descricao = typeof dados.descricao === 'string' ? dados.descricao.trim() : dados.descricao;
  const descricaoVenda = descricao === undefined || descricao === ''
    ? 'Venda no PDV virtual'
    : texto(descricao, 'Descrição', 1, 140);

  return db.transaction(() => {
    if (maquininhaId !== null && (!Number.isSafeInteger(maquininhaId) || !db.prepare(
      'SELECT 1 FROM maquininhas_pedidos WHERE id = ? AND cliente_id = ?'
    ).get(maquininhaId, clienteId))) {
      throw new ApiError(400, 'A maquininha não está vinculada à sua conta.');
    }
    const transacao = inserirTransacao(db, {
      cliente_id: clienteId,
      maquininha_id: maquininhaId,
      tipo: 'venda',
      modalidade,
      bandeira: marca,
      descricao: descricaoVenda,
      ...valores
    });
    const saldoAnterior = obterSaldoEmCentavos(db, clienteId);
    const saldo_atual = atualizarSaldo(db, clienteId, saldoAnterior + Math.round(valores.valor_liquido * 100));
    return { transacao, saldo_atual };
  }).immediate();
}

function estornarVenda(db, clienteId, id) {
  const vendaId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(vendaId) || vendaId < 1) {
    throw new ApiError(400, 'Informe um ID de transação válido.');
  }
  return db.transaction(() => {
    const venda = db.prepare('SELECT * FROM transacoes WHERE id = ? AND cliente_id = ?').get(vendaId, clienteId);
    if (!venda) throw new ApiError(404, 'Transação não encontrada.');
    if (venda.tipo !== 'venda') throw new ApiError(422, 'Somente vendas podem ser estornadas.');
    if (db.prepare('SELECT 1 FROM transacoes WHERE estorno_de_id = ?').get(vendaId)) {
      throw new ApiError(409, 'Esta venda já foi estornada.');
    }
    const saldo = obterSaldoEmCentavos(db, clienteId);
    const liquido = Math.round(venda.valor_liquido * 100);
    if (saldo < liquido) throw new ApiError(422, 'Saldo insuficiente para estornar esta venda.');
    const estorno = inserirTransacao(db, {
      ...venda, tipo: 'saque', valor_bruto: -liquido / 100, valor_liquido: -liquido / 100,
      valor_taxa: 0, taxa_percentual: 0, descricao: `Estorno da venda #${vendaId}`, estorno_de_id: vendaId
    });
    const saldo_atual = atualizarSaldo(db, clienteId, saldo - liquido);
    return { venda: { ...venda, estornada: 1 }, estorno, saldo_atual, resumo: resumirTransacoes(db, clienteId) };
  }).immediate();
}

function resumirTransacoes(db, clienteId) {
  const totais = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN tipo = 'venda' THEN ROUND(valor_bruto * 100) ELSE 0 END), 0) / 100 AS total_bruto,
      COALESCE(SUM(ROUND(valor_taxa * 100)), 0) / 100 AS total_taxas,
      COALESCE(SUM(CASE WHEN tipo = 'venda' THEN ROUND(valor_liquido * 100) ELSE 0 END), 0) / 100 AS total_liquido,
      COALESCE(SUM(CASE WHEN tipo = 'saque' THEN -ROUND(valor_liquido * 100) ELSE 0 END), 0) / 100 AS total_saques
    FROM transacoes AS t WHERE cliente_id = ? AND estorno_de_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM transacoes WHERE estorno_de_id = t.id)
  `).get(clienteId);
  return { ...totais, saldo_atual: obterSaldoEmCentavos(db, clienteId) / 100 };
}

function listarTransacoes(db, clienteId, modalidade) {
  const query = `
    SELECT t.*, EXISTS (SELECT 1 FROM transacoes WHERE estorno_de_id = t.id) AS estornada
    FROM transacoes AS t WHERE cliente_id = ?
  `;
  const order = 'ORDER BY created_at DESC, id DESC';
  if (modalidade !== undefined) validarModalidade(modalidade);
  const transacoes = modalidade === undefined
    ? db.prepare(`${query} ${order}`).all(clienteId)
    : db.prepare(`${query} AND modalidade = ? ${order}`).all(clienteId, modalidade);
  return { transacoes, resumo: resumirTransacoes(db, clienteId) };
}

module.exports = { criarVenda, estornarVenda, listarTransacoes, inserirTransacao, obterSaldoEmCentavos, atualizarSaldo };
