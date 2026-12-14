const express = require('express');
const cors = require('cors');
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');
const { criarRotasApi } = require('./routes/api');
const { ApiError } = require('./utils/errors');

const frontend = resolve(__dirname, '../../frontend');
const prototipo = resolve(__dirname, '../../soft_bank_premium.html');
const paginas = { '/': 'index.html', '/pedir': 'pedir.html', '/login': 'login.html', '/dashboard': 'dashboard.html' };

function createApp({ db, jwtSecret, corsOrigin }) {
  const app = express();
  app.disable('x-powered-by');
  if (corsOrigin) app.use('/api', cors({ origin: corsOrigin }));
  app.use('/api', express.json({ limit: '16kb' }), criarRotasApi(db, jwtSecret));

  app.use(express.static(frontend, { index: false }));
  for (const [rota, arquivo] of Object.entries(paginas)) {
    app.get(rota, (req, res, next) => {
      const pagina = resolve(frontend, arquivo);
      if (existsSync(pagina)) return res.sendFile(pagina);
      if (rota === '/' && existsSync(prototipo)) return res.sendFile(prototipo);
      next();
    });
  }

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof ApiError) return res.status(error.status).json({ mensagem: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ mensagem: 'O JSON enviado é inválido.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ mensagem: 'Os dados enviados excedem o limite.' });
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ mensagem: 'Não foi possível processar a solicitação.' });
    }
    console.error('Falha interna na API:', error.code ?? error.name);
    res.status(500).json({ mensagem: 'Ocorreu um erro interno. Tente novamente.' });
  });

  return app;
}

module.exports = { createApp };
