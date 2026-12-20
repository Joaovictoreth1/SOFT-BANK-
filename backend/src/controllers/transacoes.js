const { criarVenda, estornarVenda, listarTransacoes } = require('../services/transacoes');

function transacoesController(db) {
  return {
    criar(req, res) {
      res.status(201).json(criarVenda(db, req.cliente.id, req.body));
    },
    estornar(req, res) {
      res.status(201).json(estornarVenda(db, req.cliente.id, req.params.id));
    },
    listar(req, res) {
      res.json(listarTransacoes(db, req.cliente.id, req.query.modalidade));
    }
  };
}

module.exports = { transacoesController };
