const { ApiError } = require('./errors');

// Pontos-base: 99 pontos equivalem a 0,99%. Cada parcela adicional soma 90.
const TAXAS = Object.freeze({ debito: 99, credito_1x: 249, credito_parcelado: 249, pix: 0 });

function validarModalidade(modalidade) {
  if (typeof modalidade !== 'string' || !Object.hasOwn(TAXAS, modalidade)) {
    throw new ApiError(400, 'Selecione uma modalidade de venda válida.');
  }
}

function calcularVenda(centavos, modalidade, parcelas = 1) {
  validarModalidade(modalidade);
  const quantidade = typeof parcelas === 'string' && /^\d{1,2}$/.test(parcelas)
    ? Number(parcelas)
    : parcelas;
  const parcelado = modalidade === 'credito_parcelado';
  if (!Number.isInteger(quantidade) || (parcelado ? quantidade < 2 || quantidade > 12 : quantidade !== 1)) {
    throw new ApiError(400, parcelado ? 'Escolha de 2 a 12 parcelas.' : 'Esta modalidade não aceita parcelamento.');
  }
  const taxa = TAXAS[modalidade] + (quantidade - 1) * 90;
  const taxaEmCentavos = Math.round(centavos * taxa / 10000);
  return {
    parcelas: quantidade,
    valor_bruto: centavos / 100,
    taxa_percentual: taxa / 100,
    valor_taxa: taxaEmCentavos / 100,
    valor_liquido: (centavos - taxaEmCentavos) / 100
  };
}

module.exports = { validarModalidade, calcularVenda };
