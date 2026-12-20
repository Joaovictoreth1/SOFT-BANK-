const { Router } = require('express');
const { authController } = require('../controllers/auth');
const { pedidosController } = require('../controllers/pedidos');
const { transacoesController } = require('../controllers/transacoes');
const { saquesController } = require('../controllers/saques');
const { exigirLogin } = require('../middlewares/auth');
const { ApiError } = require('../utils/errors');

function criarRotasApi(db, jwtSecret) {
  const router = Router();
  const autenticado = exigirLogin(db, jwtSecret);
  const auth = authController(db, jwtSecret);
  const pedidos = pedidosController(db, jwtSecret);
  const transacoes = transacoesController(db);
  const saques = saquesController(db);

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/health', (req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok' });
  });
  router.post('/auth/login', exigirObjeto, auth.login);
  router.get('/auth/me', autenticado, auth.me);
  router.post('/pedidos', exigirObjeto, pedidos.criar);
  router.post('/pedidos/adicional', autenticado, exigirObjeto, pedidos.criarAdicional);
  router.get('/pedidos', autenticado, pedidos.listar);
  router.get('/transacoes', autenticado, transacoes.listar);
  router.post('/transacoes', autenticado, exigirObjeto, transacoes.criar);
  router.post('/transacoes/:id/estornar', autenticado, transacoes.estornar);
  router.get('/saques', autenticado, saques.listar);
  router.post('/saques', autenticado, exigirObjeto, saques.criar);
  router.use((req, res) => res.status(404).json({ mensagem: 'Rota da API não encontrada.' }));
  return router;
}

function exigirObjeto(req, res, next) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new ApiError(400, 'Envie os dados em um objeto JSON.');
  }
  next();
}

module.exports = { criarRotasApi };
