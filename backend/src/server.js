const { randomBytes } = require('node:crypto');
const { resolve } = require('node:path');
const { createApp } = require('./app');
const { openDatabase } = require('./config/database');
const { seedDatabase } = require('./seed');

require('dotenv').config({ path: resolve(__dirname, '../.env'), quiet: true });

const host = process.env.HOST || '127.0.0.1';
const port = process.env.PORT || '3000';
const jwtSecret = process.env.JWT_SECRET || randomBytes(32).toString('hex');
if (Buffer.byteLength(jwtSecret) < 32) throw new Error('JWT_SECRET deve ter pelo menos 32 bytes.');

const db = openDatabase(process.env.DATABASE_PATH);
seedDatabase(db);
createApp({ db, jwtSecret, corsOrigin: process.env.CORS_ORIGIN }).listen(Number(port), host, () => {
  console.log(`Soft Bank disponível em http://${host}:${port}`);
});
