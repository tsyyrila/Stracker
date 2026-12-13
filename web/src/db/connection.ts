import type { Db, TrackedDb } from './sqlite';

let current: Db | undefined;

export function getDb(): Db {
  if (!current) throw new Error('The database is not open yet');
  return current;
}

export function setDb(db: Db): void {
  current = db;
}

type Sqlite3Init = typeof import('@sqlite.org/sqlite-wasm').default;
let sqlite3Promise: ReturnType<Sqlite3Init> | undefined;

/** Loads the sqlite-wasm module once per realm (worker, or the Node test process). */
export async function loadSqlite3() {
  sqlite3Promise ??= import('@sqlite.org/sqlite-wasm').then((m) => m.default());
  return sqlite3Promise;
}

/** A fresh migrated and seeded in-memory database, installed as the current one. */
export async function openMemoryDb(): Promise<TrackedDb> {
  const [sqlite3, { createDb }, { prepareDb }] = await Promise.all([
    loadSqlite3(),
    import('./sqlite'),
    import('./bootstrap'),
  ]);
  const db = createDb(new sqlite3.oo1.DB(':memory:', 'c'));
  prepareDb(db);
  db.takeWrittenTables();
  setDb(db);
  return db;
}
