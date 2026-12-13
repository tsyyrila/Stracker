import * as settings from '../repo/settings';
import * as library from '../repo/library';
import * as templates from '../repo/templates';
import * as programs from '../repo/programs';
import * as sessions from '../repo/sessions';
import * as bodyweight from '../repo/bodyweight';
import * as stats from '../repo/stats';
import * as backup from '../repo/backup';
import * as csvImport from '../repo/csvImport';
import type { Repos } from './repos';
import type { TrackedDb } from './sqlite';
import type { TableName } from './types';

const modules: Record<keyof Repos, object> = {
  settings,
  library,
  templates,
  programs,
  sessions,
  bodyweight,
  stats,
  backup,
  csvImport,
};

export interface DispatchResult {
  ok: boolean;
  result?: unknown;
  error?: string;
  tables: TableName[];
}

export async function dispatch(db: TrackedDb, module: string, fn: string, args: unknown[]): Promise<DispatchResult> {
  try {
    const ns = (modules as Record<string, Record<string, unknown> | undefined>)[module];
    const target = ns && Object.hasOwn(modules, module) ? ns[fn] : undefined;
    if (typeof target !== 'function') throw new Error(`Unknown repository function ${module}.${fn}`);
    const result = await target(...args);
    return { ok: true, result, tables: db.takeWrittenTables() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), tables: db.takeWrittenTables() };
  }
}
