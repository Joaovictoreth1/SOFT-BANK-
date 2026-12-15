const jwt = require('jsonwebtoken');
const { obterCliente } = require('../services/clientes');
const { ApiError } = require('../utils/errors');

const TOKEN_OPTIONS = { algorithm: 'HS256', issuer: 'soft-bank', audience: 'lojista' };

function gerarToken(cliente, secret) {
  return jwt.sign({}, secret, { ...TOKEN_OPTIONS, subject: String(cliente.id), expiresIn: '8h' });
}

function exigirLogin(db, secret) {
  return (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) throw new ApiError(401, 'Entre na sua conta para continuar.');
    let payload;
    try {
      payload = jwt.verify(token, secret, {
        algorithms: [TOKEN_OPTIONS.algorithm],
        issuer: TOKEN_OPTIONS.issuer,
        audience: TOKEN_OPTIONS.audience
      });
    } catch {
      throw new ApiError(401, 'Sessão inválida ou expirada. Entre novamente.');
    }
    const cliente = obterCliente(db, Number(payload.sub));
    if (!cliente) throw new ApiError(401, 'Sessão inválida ou expirada. Entre novamente.');
    req.cliente = cliente;
    next();
  };
}

module.exports = { gerarToken, exigirLogin };
