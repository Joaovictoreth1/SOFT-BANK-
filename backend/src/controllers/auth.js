const { gerarToken } = require('../middlewares/auth');
const { autenticarCliente } = require('../services/clientes');

function authController(db, jwtSecret) {
  return {
    async login(req, res) {
      const cliente = await autenticarCliente(db, req.body);
      res.json({ token: gerarToken(cliente, jwtSecret), cliente });
    },
    me(req, res) {
      res.json({ cliente: req.cliente });
    }
  };
}

module.exports = { authController };
