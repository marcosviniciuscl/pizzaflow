import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { env } from '../config/env.js';

// ---------------------------------------------------------------------------
// Banco SQLite (single-file, zero-config). O DDL abaixo é idempotente e roda
// a cada boot — suficiente para a versão inicial. Quando o projeto precisar
// de Postgres/multi-instância, a camada de dados já está isolada aqui.
// ---------------------------------------------------------------------------

const DDL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS pizzarias (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  nome        TEXT NOT NULL,
  descricao   TEXT NOT NULL DEFAULT '',
  endereco    TEXT NOT NULL DEFAULT '',
  telefone    TEXT NOT NULL DEFAULT '',
  horario     TEXT NOT NULL DEFAULT '',
  logo_emoji  TEXT NOT NULL DEFAULT '🍕',
  cor         TEXT NOT NULL DEFAULT '#e11d48',
  ativa       INTEGER NOT NULL DEFAULT 1,
  criado_em   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS usuarios (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nome        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE,
  senha_hash  TEXT NOT NULL,
  papel       TEXT NOT NULL DEFAULT 'cliente'
              CHECK (papel IN ('root','admin','staff','cliente')),
  pizzaria_id INTEGER REFERENCES pizzarias(id) ON DELETE SET NULL,
  ativo       INTEGER NOT NULL DEFAULT 1,
  criado_em   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recursos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  chave       TEXT NOT NULL UNIQUE,
  nome        TEXT NOT NULL,
  descricao   TEXT NOT NULL DEFAULT '',
  icone       TEXT NOT NULL DEFAULT '⭐'
);

CREATE TABLE IF NOT EXISTS pizzaria_recursos (
  pizzaria_id INTEGER NOT NULL REFERENCES pizzarias(id) ON DELETE CASCADE,
  recurso_id  INTEGER NOT NULL REFERENCES recursos(id) ON DELETE CASCADE,
  PRIMARY KEY (pizzaria_id, recurso_id)
);

CREATE TABLE IF NOT EXISTS categorias (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  pizzaria_id INTEGER NOT NULL REFERENCES pizzarias(id) ON DELETE CASCADE,
  nome        TEXT NOT NULL,
  ordem       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS itens (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  pizzaria_id  INTEGER NOT NULL REFERENCES pizzarias(id) ON DELETE CASCADE,
  categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
  nome         TEXT NOT NULL,
  descricao    TEXT NOT NULL DEFAULT '',
  preco        INTEGER NOT NULL,
  emoji        TEXT NOT NULL DEFAULT '🍕',
  disponivel   INTEGER NOT NULL DEFAULT 1,
  criado_em    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tamanhos (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
  nome    TEXT NOT NULL,
  preco   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pedidos (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo          TEXT NOT NULL UNIQUE,
  pizzaria_id     INTEGER NOT NULL REFERENCES pizzarias(id) ON DELETE CASCADE,
  cliente_nome    TEXT NOT NULL,
  cliente_telefone TEXT NOT NULL,
  tipo            TEXT NOT NULL DEFAULT 'entrega'
                  CHECK (tipo IN ('entrega','retirada')),
  endereco        TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'pendente'
                  CHECK (status IN ('pendente','aceito','preparando','pronto','entregue','cancelado')),
  total           INTEGER NOT NULL DEFAULT 0,
  criado_em       TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pedido_itens (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id     INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  item_nome     TEXT NOT NULL,
  tamanho_nome  TEXT,
  emoji         TEXT NOT NULL DEFAULT '🍕',
  quantidade    INTEGER NOT NULL DEFAULT 1,
  preco_unitario INTEGER NOT NULL,
  observacao    TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(pizzaria_id, status);
CREATE INDEX IF NOT EXISTS idx_itens_pizzaria ON itens(pizzaria_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_pizzaria ON usuarios(pizzaria_id);
`;

fs.mkdirSync(path.dirname(env.databasePath), { recursive: true });

const db = new Database(env.databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(DDL);

export { db };
export type DB = typeof db;
