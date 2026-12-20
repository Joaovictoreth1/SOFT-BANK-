const Database = require('better-sqlite3');
const { mkdirSync, readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');

const databaseDirectory = resolve(__dirname, '../../../database');

function openDatabase(filename = resolve(databaseDirectory, 'soft-bank.sqlite')) {
  if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true });
  const db = new Database(filename);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.transaction(() => {
    const columns = db.pragma('table_info(transacoes)');
    if (columns.length && !columns.some(({ name }) => name === 'estorno_de_id')) {
      db.exec('ALTER TABLE transacoes ADD COLUMN estorno_de_id INTEGER REFERENCES transacoes(id)');
    }
    db.exec(readFileSync(resolve(databaseDirectory, 'schema.sql'), 'utf8'));
  }).immediate();
  return db;
}

module.exports = { openDatabase };
