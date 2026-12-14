const { ApiError } = require('./errors');

const MODELOS = ['Soft Bank Pro', 'Soft Bank Mini'];
const BANDEIRAS_CARTAO = ['Visa', 'Mastercard', 'Elo'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function texto(value, label, min, max) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (clean.length < min || clean.length > max) {
    throw new ApiError(400, `${label} deve ter entre ${min} e ${max} caracteres.`);
  }
  return clean;
}

function documento(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  const digits = raw.replace(/[.\/-]/g, '');
  if (!/^(\d{11}|\d{14})$/.test(digits) || /^(\d)\1+$/.test(digits)) {
    throw new ApiError(400, 'Informe um CPF ou CNPJ válido.');
  }
  return digits;
}

function email(value) {
  const clean = texto(value, 'E-mail', 3, 254).toLowerCase();
  if (!EMAIL_PATTERN.test(clean)) throw new ApiError(400, 'Informe um e-mail válido.');
  return clean;
}

function telefone(value) {
  const clean = texto(value, 'Telefone', 10, 24);
  const digits = clean.replace(/[\s().-]/g, '');
  if (!/^(?:\+?55)?\d{10,11}$/.test(digits)) {
    throw new ApiError(400, 'Informe um telefone com DDD.');
  }
  return clean;
}

function senha(value) {
  if (typeof value !== 'string' || value.trim().length < 6 || Buffer.byteLength(value) > 72) {
    throw new ApiError(400, 'A senha deve ter pelo menos 6 caracteres e no máximo 72 bytes.');
  }
  return value;
}

function modelo(value) {
  if (!MODELOS.includes(value)) throw new ApiError(400, 'Selecione um modelo de maquininha.');
  return value;
}

function bandeira(value, modalidade) {
  if (modalidade === 'pix') {
    if (value == null || value === 'Pix') return 'Pix';
  } else if (BANDEIRAS_CARTAO.includes(value)) {
    return value;
  }
  throw new ApiError(400, 'Selecione uma bandeira compatível com a modalidade.');
}

function valorEmCentavos(value) {
  const raw = typeof value === 'number' || typeof value === 'string' ? String(value).trim() : '';
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(raw) || Number(raw) <= 0) {
    throw new ApiError(400, 'Informe um valor positivo com até 9 dígitos inteiros e duas casas decimais.');
  }
  return Math.round(Number(raw) * 100);
}

function chavePix(value, tipo) {
  const chave = texto(value, 'Chave Pix', 3, 254);
  const digits = chave.replace(/[.\/-]/g, '');
  const phone = chave.replace(/[\s().-]/g, '');
  const matches = {
    email: EMAIL_PATTERN.test(chave),
    telefone: /^(?:\+?55)?\d{10,11}$/.test(phone),
    cpf: /^\d{11}$/.test(digits) && !/^(\d)\1+$/.test(digits),
    cnpj: /^\d{14}$/.test(digits) && !/^(\d)\1+$/.test(digits),
    aleatoria: /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(chave)
  };
  const tipoChave = tipo ?? ['email', 'cpf', 'cnpj', 'telefone', 'aleatoria'].find((item) => matches[item]);
  if (typeof tipoChave !== 'string' || !Object.hasOwn(matches, tipoChave) || !matches[tipoChave]) {
    throw new ApiError(400, 'Informe uma chave Pix válida (CPF, CNPJ, e-mail, telefone ou chave aleatória).');
  }
  return { chave_pix: chave, tipo_chave: tipoChave };
}

module.exports = { texto, documento, email, telefone, senha, modelo, bandeira, valorEmCentavos, chavePix };
