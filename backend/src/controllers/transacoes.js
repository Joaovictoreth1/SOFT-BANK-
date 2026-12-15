const { criarVenda, listarTransacoes } = require('../services/transacoes');

function transacoesController(db) {
  return {
    criar(req, res) {
      res.status(201).json(criarVenda(db, req.cliente.id, req.body));
    },
    listar(req, res) {
      res.json(listarTransacoes(db, req.cliente.id, req.query.modalidade));
    }
  };
}

module.exports = { transacoesController };
