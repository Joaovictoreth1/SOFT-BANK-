const { ApiError } = require('../utils/errors');
const { calcularVenda, validarModalidade } = require('../utils/fees');
const { bandeira, valorEmCentavos } = require('../utils/validators');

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
      valor_bruto, taxa_percentual, valor_taxa, valor_liquido, descricao
    ) VALUES (
      @cliente_id, @maquininha_id, @tipo, @modalidade, @bandeira, @parcelas,
      @valor_bruto, @taxa_percentual, @valor_taxa, @valor_liquido, @descricao
    ) RETURNING *
  `).get(transacao);
}

function criarVenda(db, clienteId, dados) {
  const { modalidade, maquininha_id: maquininhaId = null } = dados;
  const valores = calcularVenda(valorEmCentavos(dados.valor_bruto), modalidade, dados.parcelas);
  const marca = bandeira(dados.bandeira, modalidade);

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
      descricao: 'Venda no PDV virtual',
      ...valores
    });
    const saldoAnterior = obterSaldoEmCentavos(db, clienteId);
    const saldo_atual = atualizarSaldo(db, clienteId, saldoAnterior + Math.round(valores.valor_liquido * 100));
    return { transacao, saldo_atual };
  }).immediate();
}

function listarTransacoes(db, clienteId, modalidade) {
  const query = 'SELECT * FROM transacoes WHERE cliente_id = ?';
  const order = 'ORDER BY created_at DESC, id DESC';
  if (modalidade !== undefined) validarModalidade(modalidade);
  const transacoes = modalidade === undefined
    ? db.prepare(`${query} ${order}`).all(clienteId)
    : db.prepare(`${query} AND modalidade = ? ${order}`).all(clienteId, modalidade);
  const totais = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN tipo = 'venda' THEN ROUND(valor_bruto * 100) ELSE 0 END), 0) / 100 AS total_bruto,
      COALESCE(SUM(ROUND(valor_taxa * 100)), 0) / 100 AS total_taxas,
      COALESCE(SUM(CASE WHEN tipo = 'venda' THEN ROUND(valor_liquido * 100) ELSE 0 END), 0) / 100 AS total_liquido,
      COALESCE(SUM(CASE WHEN tipo = 'saque' THEN -ROUND(valor_liquido * 100) ELSE 0 END), 0) / 100 AS total_saques
    FROM transacoes WHERE cliente_id = ?
  `).get(clienteId);
  return { transacoes, resumo: { ...totais, saldo_atual: obterSaldoEmCentavos(db, clienteId) / 100 } };
}

module.exports = { criarVenda, listarTransacoes, inserirTransacao, obterSaldoEmCentavos, atualizarSaldo };
