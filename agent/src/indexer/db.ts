// Penyimpanan indexer di sqlite bawaan Node. Jumlah uang disimpan sebagai teks desimal supaya tidak terpotong.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type Db = DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS events (
  tx TEXT NOT NULL,
  log_index INTEGER NOT NULL,
  block INTEGER NOT NULL,
  name TEXT NOT NULL,
  group_id INTEGER,
  args TEXT NOT NULL,
  PRIMARY KEY (tx, log_index)
);
CREATE INDEX IF NOT EXISTS events_group ON events (group_id, block, log_index);

CREATE TABLE IF NOT EXISTS groups (
  id INTEGER PRIMARY KEY,
  creator TEXT NOT NULL,
  size INTEGER NOT NULL,
  round INTEGER NOT NULL,
  unwon_active INTEGER NOT NULL,
  fee_bps INTEGER NOT NULL,
  coverage_bps INTEGER NOT NULL,
  status INTEGER NOT NULL,
  contribution TEXT NOT NULL,
  min_collateral TEXT NOT NULL,
  period INTEGER,
  reveal_window INTEGER,
  contribute_deadline INTEGER NOT NULL,
  reveal_deadline INTEGER NOT NULL,
  pot TEXT NOT NULL,
  deferred_count INTEGER NOT NULL,
  uncovered_debt TEXT NOT NULL,
  updated_block INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
  group_id INTEGER NOT NULL,
  address TEXT NOT NULL,
  position INTEGER NOT NULL,
  won INTEGER NOT NULL,
  expelled INTEGER NOT NULL,
  won_round INTEGER NOT NULL,
  last_paid_round INTEGER NOT NULL,
  commit_round INTEGER NOT NULL,
  revealed_round INTEGER NOT NULL,
  deferred_round INTEGER NOT NULL,
  miss_count INTEGER NOT NULL,
  collateral TEXT NOT NULL,
  withheld TEXT NOT NULL,
  claimable TEXT NOT NULL,
  debt TEXT NOT NULL,
  credit TEXT NOT NULL,
  updated_block INTEGER NOT NULL,
  PRIMARY KEY (group_id, address)
);

-- Tautan alamat ke chat pribadi Telegram. Tidak pernah keluar lewat API atau lembar fakta AI.
CREATE TABLE IF NOT EXISTS contacts (address TEXT PRIMARY KEY, chat_id TEXT NOT NULL, linked_at INTEGER NOT NULL);
-- Permintaan tautan yang belum dibuktikan. Beberapa permintaan per chat boleh berlaku bersamaan (paling banyak 5),
-- jadi pesan lama yang belum kedaluwarsa tetap bisa dipakai. Tabel lama pending_links (satu per chat) dibuang:
-- isinya hanya permintaan 15 menit, tidak ada yang hilang secara berarti.
DROP TABLE IF EXISTS pending_links;
CREATE TABLE IF NOT EXISTS link_requests (
  nonce TEXT PRIMARY KEY, chat_id TEXT NOT NULL, address TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS link_requests_chat ON link_requests (chat_id);

-- Pemakaian penjelas AI per hari, untuk batas per chat dan batas harian total.
CREATE TABLE IF NOT EXISTS ai_usage (day TEXT NOT NULL, chat_id TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (day, chat_id));

CREATE TABLE IF NOT EXISTS reminders_sent (
  group_id INTEGER NOT NULL,
  round INTEGER NOT NULL,
  address TEXT NOT NULL,
  kind TEXT NOT NULL,
  slot INTEGER NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (group_id, round, address, kind, slot)
);
`;

export function openDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec(SCHEMA);
  return db;
}

export function getMeta(db: Db, key: string): string | undefined {
  const row = db.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value;
}

export function setMeta(db: Db, key: string, value: string): void {
  db.prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(
    key,
    value,
  );
}

/** JSON yang aman untuk bigint. */
export function toJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
}
