// db.js
// Responsável por abrir a conexão com o SQLite e garantir que a tabela exista
// assim que o servidor iniciar (CREATE TABLE IF NOT EXISTS).

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'foodtruck.db');
const db = new Database(dbPath);

// Recomendado para melhorar concorrência/segurança de escrita do SQLite
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS pratos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    preco REAL NOT NULL,
    categoria TEXT NOT NULL,
    disponivel INTEGER NOT NULL DEFAULT 1
  );
`);

module.exports = db;
