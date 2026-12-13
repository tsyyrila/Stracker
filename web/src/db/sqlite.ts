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

// Foreign keys change rows without any statement naming them: deleting a key table removes or nulls rows
// in these tables too, and live queries reading them must reload.
const CASCADES: Partial<Record<TableName, TableName[]>> = {
  exercise: ['exercise_muscle', 'program_max'],
  workout_template: ['template_exercise', 'template_set', 'program_slot', 'workout_session'],
  template_exercise: ['template_set'],
  program: ['program_slot', 'program_max', 'program_week', 'workout_template', 'template_exercise', 'template_set', 'workout_session'],
  workout_session: ['session_exercise', 'set_entry'],
  session_exercise: ['set_entry'],
};

// A write is detected from the statement text, so only the statement kinds the repositories use are listed.
// `removes` marks statements that can delete rows (REPLACE deletes the row it conflicts with), so the tables
// that lose rows through foreign keys count as written too.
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

function createTransactionRunner(raw: Database): <T>(fn: () => T) => T {
  let inTransaction = false;
  return (fn) => {
    if (inTransaction) return fn();
    raw.exec('BEGIN');
    inTransaction = true;
    try {
      const result = fn();
      inTransaction = false;
      raw.exec('COMMIT');
      return result;
    } catch (e) {
      inTransaction = false;
      raw.exec('ROLLBACK');
      throw e;
    }
  };
}

export function createDb(raw: Database): TrackedDb {
  const written = new Set<TableName>();
  const track = (sql: string) => {
    for (const t of tablesWrittenBy(sql)) written.add(t);
  };

  return {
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
    tx: createTransactionRunner(raw),
    takeWrittenTables() {
      const tables = [...written];
      written.clear();
      return tables;
    },
  };
}
