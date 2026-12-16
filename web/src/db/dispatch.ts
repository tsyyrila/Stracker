import * as settings from '../repo/settings';
import * as library from '../repo/library';
import * as templates from '../repo/templates';
import * as programs from '../repo/programs';
import * as programLibrary from '../repo/programLibrary';
import * as workoutLibrary from '../repo/workoutLibrary';
import * as sessions from '../repo/sessions';
import * as bodyweight from '../repo/bodyweight';
import * as sickDays from '../repo/sickDays';
import * as progress from '../repo/progress';
import * as quests from '../repo/quests';
import * as achievements from '../repo/achievements';
import * as milestones from '../repo/milestones';
import * as extras from '../repo/extras';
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
  programLibrary,
  workoutLibrary,
  sessions,
  bodyweight,
  sickDays,
  progress,
  quests,
  achievements,
  milestones,
  extras,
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

type RepoFunction = (...args: unknown[]) => unknown;

function findRepoFunction(module: string, fn: string): RepoFunction | undefined {
  // Own-property check: a request for "toString" must not reach Object.prototype.
  if (!Object.hasOwn(modules, module)) return undefined;
  const target = (modules[module as keyof Repos] as Record<string, unknown>)[fn];
  return typeof target === 'function' ? (target as RepoFunction) : undefined;
}

/** Calls one repository function; a thrown error becomes `ok: false`. Always reports the tables written so far. */
export async function dispatch(db: TrackedDb, module: string, fn: string, args: unknown[]): Promise<DispatchResult> {
  try {
    const target = findRepoFunction(module, fn);
    if (!target) throw new Error(`Unknown repository function ${module}.${fn}`);
    const result = await target(...args);
    return { ok: true, result, tables: db.takeWrittenTables() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), tables: db.takeWrittenTables() };
  }
}
