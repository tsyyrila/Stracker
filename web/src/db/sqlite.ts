import type { BindingSpec, Database } from '@sqlite.org/sqlite-wasm';
import type { TableName } from './types';

export interface Db {
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[];
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): T | undefined;
  run(sql: string, params?: unknown[]): { changes: number; lastInsertRowid: number };
  tx<T>(fn: () => T): T; // nested calls join the outer transaction
}

export interface TrackedDb extends Db {
  /** Tables written since the previous call; clears the record. */
  takeWrittenTables(): TableName[];
}

// Tables whose rows a DELETE (or REPLACE conflict) on the key table removes or nulls through foreign keys.
const CASCADES: Partial<Record<TableName, TableName[]>> = {
  exercise: ['exercise_muscle'],
  workout_template: ['template_exercise', 'template_set', 'program_slot', 'workout_session'],
  template_exercise: ['template_set'],
  program: ['program_slot'],
  workout_session: ['session_exercise', 'set_entry'],
  session_exercise: ['set_entry'],
};

const WRITE_PATTERNS: { re: RegExp; removes: boolean }[] = [
  { re: /^\s*INSERT\s+OR\s+REPLACE\s+INTO\s+["`[]?(\w+)/i, removes: true },
  { re: /^\s*REPLACE\s+INTO\s+["`[]?(\w+)/i, removes: true },
  { re: /^\s*INSERT(?:\s+OR\s+\w+)?\s+INTO\s+["`[]?(\w+)/i, removes: false },
  { re: /^\s*UPDATE(?:\s+OR\s+\w+)?\s+["`[]?(\w+)/i, removes: false },
  { re: /^\s*DELETE\s+FROM\s+["`[]?(\w+)/i, removes: true },
];

function tablesWrittenBy(sql: string): TableName[] {
  for (const { re, removes } of WRITE_PATTERNS) {
    const match = re.exec(sql);
    if (!match) continue;
    const table = match[1] as TableName;
    return removes ? [table, ...(CASCADES[table] ?? [])] : [table];
  }
  return [];
}

function toBindable(params: unknown[] | undefined): BindingSpec | undefined {
  if (!params || params.length === 0) return undefined;
  return params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? (p ? 1 : 0) : p)) as BindingSpec;
}

export function createDb(raw: Database): TrackedDb {
  const written = new Set<TableName>();
  let depth = 0;

  const track = (sql: string) => {
    for (const t of tablesWrittenBy(sql)) written.add(t);
  };

  const db: TrackedDb = {
    all<T>(sql: string, params?: unknown[]): T[] {
      track(sql);
      return raw.selectObjects(sql, toBindable(params)) as T[];
    },
    get<T>(sql: string, params?: unknown[]): T | undefined {
      track(sql);
      return raw.selectObject(sql, toBindable(params)) as T | undefined;
    },
    run(sql, params) {
      track(sql);
      raw.exec({ sql, bind: toBindable(params) });
      return {
        changes: raw.changes(),
        lastInsertRowid: Number(raw.selectValue('SELECT last_insert_rowid()')),
      };
    },
    tx<T>(fn: () => T): T {
      if (depth > 0) return fn();
      raw.exec('BEGIN');
      depth = 1;
      try {
        const result = fn();
        depth = 0;
        raw.exec('COMMIT');
        return result;
      } catch (e) {
        depth = 0;
        raw.exec('ROLLBACK');
        throw e;
      }
    },
    takeWrittenTables() {
      const tables = [...written];
      written.clear();
      return tables;
    },
  };
  return db;
}
