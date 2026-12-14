const { criarSaque, listarSaques } = require('../services/saques');

function saquesController(db) {
  return {
    criar(req, res) {
      res.status(201).json(criarSaque(db, req.cliente.id, req.body));
    },
    listar(req, res) {
      res.json({ saques: listarSaques(db, req.cliente.id) });
    }
  };
}

module.exports = { saquesController };
