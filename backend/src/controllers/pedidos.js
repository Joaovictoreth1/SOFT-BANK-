const { gerarToken } = require('../middlewares/auth');
const { criarPedido, criarPedidoAdicional, listarPedidos } = require('../services/pedidos');

function pedidosController(db, jwtSecret) {
  return {
    async criar(req, res) {
      const pedido = await criarPedido(db, req.body);
      res.status(201).json({ ...pedido, token: gerarToken(pedido.cliente, jwtSecret) });
    },
    criarAdicional(req, res) {
      res.status(201).json(criarPedidoAdicional(db, req.cliente, req.body));
    },
    listar(req, res) {
      res.json({ pedidos: listarPedidos(db, req.cliente.id) });
    }
  };
}

module.exports = { pedidosController };
