const { ApiError } = require('../utils/errors');
const { chavePix, texto, valorEmCentavos } = require('../utils/validators');
const { inserirTransacao, obterSaldoEmCentavos, atualizarSaldo } = require('./transacoes');

function criarSaque(db, clienteId, dados) {
  const chave = chavePix(dados.chave_pix, dados.tipo_chave);
  const centavos = valorEmCentavos(dados.valor);
  const valor = centavos / 100;
  const descricao = dados.descricao === undefined || dados.descricao === ''
    ? 'Transferência Pix simulada'
    : texto(dados.descricao, 'Descrição', 1, 140);
  return db.transaction(() => {
    const saldo = obterSaldoEmCentavos(db, clienteId);
    if (saldo < centavos) throw new ApiError(422, 'Saldo insuficiente para realizar o saque.');
    const transacao = inserirTransacao(db, {
      cliente_id: clienteId,
      maquininha_id: null,
      tipo: 'saque',
      modalidade: 'pix',
      bandeira: 'Pix',
      parcelas: 1,
      valor_bruto: -valor,
      taxa_percentual: 0,
      valor_taxa: 0,
      valor_liquido: -valor,
      descricao
    });
    const saque = db.prepare(`
      INSERT INTO saques (cliente_id, transacao_id, chave_pix, tipo_chave, valor)
      VALUES (?, ?, ?, ?, ?) RETURNING *
    `).get(clienteId, transacao.id, chave.chave_pix, chave.tipo_chave, valor);
    const saldo_atual = atualizarSaldo(db, clienteId, saldo - centavos);
    return { saque, transacao, saldo_atual };
  }).immediate();
}

function listarSaques(db, clienteId) {
  return db.prepare('SELECT * FROM saques WHERE cliente_id = ? ORDER BY created_at DESC, id DESC').all(clienteId);
}

module.exports = { criarSaque, listarSaques };
