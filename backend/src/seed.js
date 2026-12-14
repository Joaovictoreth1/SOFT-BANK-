const bcrypt = require('bcryptjs');
const { resolve } = require('node:path');
const { openDatabase } = require('./config/database');
const { criarVenda } = require('./services/transacoes');
const { criarSaque } = require('./services/saques');

const DIA_MS = 24 * 60 * 60 * 1000;
const VENDAS_DEMO = [
  [10, 87.50, 'debito', 'Visa', 1],
  [9, 124.90, 'credito_1x', 'Mastercard', 1],
  [8, 42.30, 'pix', 'Pix', 1],
  [7, 219.00, 'credito_parcelado', 'Elo', 3],
  [6, 63.45, 'debito', 'Elo', 1],
  [5, 92.00, 'pix', 'Pix', 1],
  [4, 175.20, 'credito_1x', 'Visa', 1],
  [3, 318.50, 'credito_parcelado', 'Mastercard', 6],
  [2, 53.60, 'debito', 'Mastercard', 1]
];

function seedDatabase(db) {
  return db.transaction(() => {
    if (db.prepare('SELECT 1 FROM clientes LIMIT 1').get()) return false;
    const agora = Date.now();
    const dataAnterior = (dias) => new Date(agora - dias * DIA_MS).toISOString();
    const endereco = 'Rua da Demonstração, 123, São Paulo – SP';
    const clienteId = db.prepare(`
      INSERT INTO clientes (nome, documento, email, telefone, endereco, senha_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      'Café & Padaria Soft LTDA', '12345678000190', 'loja@softbank.com.br', '(11) 91234-5678',
      endereco, bcrypt.hashSync('123456', 10), dataAnterior(30)
    ).lastInsertRowid;
    const inserirPedido = db.prepare(`
      INSERT INTO maquininhas_pedidos (cliente_id, protocolo, modelo, status, endereco_entrega, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const dataPro = dataAnterior(25);
    const proId = inserirPedido.run(
      clienteId, `SB-${dataPro.slice(0, 10).replaceAll('-', '')}-0001`, 'Soft Bank Pro', 'Entregue', endereco, dataPro
    ).lastInsertRowid;
    const dataMini = dataAnterior(3);
    inserirPedido.run(
      clienteId, `SB-${dataMini.slice(0, 10).replaceAll('-', '')}-0002`, 'Soft Bank Mini', 'Em trânsito', endereco, dataMini
    );

    const datarTransacao = db.prepare('UPDATE transacoes SET created_at = ? WHERE id = ?');
    for (const [dias, valor_bruto, modalidade, bandeira, parcelas] of VENDAS_DEMO) {
      const { transacao } = criarVenda(db, clienteId, { valor_bruto, modalidade, bandeira, parcelas, maquininha_id: proId });
      datarTransacao.run(dataAnterior(dias), transacao.id);
    }
    const { saque, transacao } = criarSaque(db, clienteId, { chave_pix: 'destino@example.com', valor: 150 });
    datarTransacao.run(dataAnterior(1), transacao.id);
    db.prepare('UPDATE saques SET created_at = ? WHERE id = ?').run(dataAnterior(1), saque.id);
    return true;
  }).immediate();
}

if (require.main === module) {
  require('dotenv').config({ path: resolve(__dirname, '../.env'), quiet: true });
  const db = openDatabase(process.env.DATABASE_PATH);
  try {
    const criado = seedDatabase(db);
    console.log(criado ? 'Dados de demonstração criados.' : 'O banco já tem clientes; nenhum dado foi alterado.');
  } finally {
    db.close();
  }
}

module.exports = { seedDatabase };
