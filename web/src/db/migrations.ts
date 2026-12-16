import type { Db } from './sqlite';
import { renumberWeekTitle } from '../domain/weekTitle';
import { SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6, SCHEMA_V7 } from './schema';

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
  {
    version: 4,
    up(db) {
      for (const sql of SCHEMA_V4) db.run(sql);
      renumberStaleWeekTitles(db);
    },
  },
  {
    version: 5,
    up(db) {
      for (const sql of SCHEMA_V5) db.run(sql);
    },
  },
  {
    version: 6,
    up(db) {
      for (const sql of SCHEMA_V6) db.run(sql);
    },
  },
  {
    version: 7,
    up(db) {
      for (const sql of SCHEMA_V7) db.run(sql);
    },
  },
];

// Copying or removing a week used to leave a title like "Week 3 – Peak" on the week that moved.
function renumberStaleWeekTitles(db: Db): void {
  const rows = db.all<{ program_id: number; week: number; name: string }>('SELECT program_id, week, name FROM program_week');
  for (const r of rows) {
    const claimed = /^Week (\d+)(?!\d)/.exec(r.name);
    if (!claimed) continue;
    const name = renumberWeekTitle(r.name, Number(claimed[1]), r.week);
    if (name !== r.name) db.run('UPDATE program_week SET name = ? WHERE program_id = ? AND week = ?', [name, r.program_id, r.week]);
  }
}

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
