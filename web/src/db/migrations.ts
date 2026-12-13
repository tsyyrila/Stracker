import type { Db } from './sqlite';
import { SCHEMA_V1, SCHEMA_V2, SCHEMA_V3 } from './schema';

interface Migration {
  version: number;
  up(db: Db): void;
}

// Append only; a migration never drops user data.
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up(db) {
      for (const sql of SCHEMA_V1) db.run(sql);
    },
  },
  {
    version: 2,
    up(db) {
      for (const sql of SCHEMA_V2) db.run(sql);
    },
  },
  {
    version: 3,
    up(db) {
      for (const sql of SCHEMA_V3) db.run(sql);
    },
  },
];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/** Applies pending migrations in one transaction; returns the version the database had before. */
export function migrate(db: Db): number {
  return db.tx(() => {
    const before = Number(db.get<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0);
    if (before > LATEST_VERSION) {
      throw new Error(`The database is from a newer Stracker (version ${before}); update the app.`);
    }
    for (const m of MIGRATIONS) {
      if (m.version <= before) continue;
      m.up(db);
      db.run(`PRAGMA user_version = ${m.version}`);
    }
    return before;
  });
}
