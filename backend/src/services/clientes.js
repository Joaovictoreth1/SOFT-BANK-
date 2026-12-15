const bcrypt = require('bcryptjs');
const { ApiError } = require('../utils/errors');
const validar = require('../utils/validators');

const CAMPOS_PUBLICOS = 'id, nome, documento, email, telefone, endereco, saldo, created_at';
const HASH_VAZIO = bcrypt.hashSync('conta-inexistente', 10);

function obterCliente(db, id) {
  return db.prepare(`SELECT ${CAMPOS_PUBLICOS} FROM clientes WHERE id = ?`).get(id);
}

async function autenticarCliente(db, { identificador, senha }) {
  const login = typeof identificador === 'string' ? identificador.trim() : '';
  const campo = login.includes('@') ? 'email' : 'documento';
  let valor;
  try {
    valor = campo === 'email' ? validar.email(login) : validar.documento(login);
    validar.senha(senha);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    throw new ApiError(401, 'CPF/CNPJ, e-mail ou senha incorretos.');
  }
  const cliente = db.prepare(`SELECT ${CAMPOS_PUBLICOS}, senha_hash FROM clientes WHERE ${campo} = ?`).get(valor);
  const confere = await bcrypt.compare(senha, cliente?.senha_hash ?? HASH_VAZIO);
  if (!cliente || !confere) throw new ApiError(401, 'CPF/CNPJ, e-mail ou senha incorretos.');
  const { senha_hash, ...publico } = cliente;
  return publico;
}

module.exports = { obterCliente, autenticarCliente };
