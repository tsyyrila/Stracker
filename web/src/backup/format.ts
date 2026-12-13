import type {
  BodyweightEntry, E1rmFormulaId, Exercise, ExerciseMuscle, ExerciseType, MuscleGroup, MuscleRole, Program,
  ProgramSlot, SessionExercise, SetEntry, Settings, TemplateExercise, TemplateSet, WeekStart, WeightUnit,
  WorkoutSession, WorkoutTemplate,
} from '../db/types';
import { guessExerciseType } from '../domain/exerciseType';

export const BACKUP_FORMAT = 'stracker-backup';
export const CURRENT_BACKUP_SCHEMA = 3;

export type BackupSettings = Omit<Settings, 'lastBackupAt'>;

export type BackupSession = Omit<WorkoutSession, 'startedAt' | 'finishedAt'> & { startedAt: string; finishedAt: string | null };
export type BackupBodyweight = Omit<BodyweightEntry, 'measuredAt'> & { measuredAt: string };

export interface BackupFile {
  format: string;
  schemaVersion: number;
  exportedAt: string;
  settings: BackupSettings;
  muscleGroups: MuscleGroup[];
  exercises: Exercise[];
  exerciseMuscles: ExerciseMuscle[];
  templates: WorkoutTemplate[];
  templateExercises: TemplateExercise[];
  templateSets: TemplateSet[];
  programs: Program[];
  programSlots: ProgramSlot[];
  sessions: BackupSession[];
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
  bodyweightEntries: BackupBodyweight[];
}

// The same data as database rows: instants as epoch milliseconds.
export interface BackupRows {
  muscleGroups: MuscleGroup[];
  exercises: Exercise[];
  exerciseMuscles: ExerciseMuscle[];
  templates: WorkoutTemplate[];
  templateExercises: TemplateExercise[];
  templateSets: TemplateSet[];
  programs: Program[];
  programSlots: ProgramSlot[];
  sessions: WorkoutSession[];
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
  bodyweightEntries: BodyweightEntry[];
}

export interface ParsedBackup {
  settings: BackupSettings;
  rows: BackupRows;
}

const UNITS: WeightUnit[] = ['KG', 'LB'];
const WEEK_STARTS: WeekStart[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const FORMULAS: E1rmFormulaId[] = ['EPLEY'];
const TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION'];
const ROLES: MuscleRole[] = ['PRIMARY', 'SECONDARY'];
const HEX = /^#?([0-9a-fA-F]{6})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

class DecodeError extends Error {}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function bad(path: string, what: string): never {
  throw new DecodeError(`${path} ${what}`);
}

function req<T>(o: Obj, key: string, path: string, read: (v: unknown) => T | undefined, what: string): T {
  const v = read(o[key]);
  if (v === undefined) bad(path ? `${path}.${key}` : key, what);
  return v;
}

function opt<T>(o: Obj, key: string, path: string, read: (v: unknown) => T | undefined, what: string, dflt: T): T {
  if (o[key] === undefined) return dflt;
  return req(o, key, path, read, what);
}

const asInt = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : undefined);
const asNum = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const asStr = (v: unknown) => (typeof v === 'string' ? v : undefined);
const asBool = (v: unknown) => (typeof v === 'boolean' ? v : undefined);
const asDate = (v: unknown) => (typeof v === 'string' && DATE.test(v) ? v : undefined);
const asInstant = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : undefined);
const oneOf = <T extends string>(allowed: T[]) => (v: unknown) => allowed.find((a) => a === v);
const orNull = <T>(read: (v: unknown) => T | undefined) => (v: unknown) => (v === null ? null : read(v));

function list<T>(file: Obj, key: string, row: (o: Obj, path: string) => T): T[] {
  const v = file[key];
  if (v === undefined) return [];
  if (!Array.isArray(v)) bad(key, 'must be a list');
  return v.map((item, i) => {
    if (!isObj(item)) bad(`${key}[${i}]`, 'must be an object');
    return row(item, `${key}[${i}]`);
  });
}

const id = (o: Obj, p: string) => req(o, 'id', p, asInt, 'must be an integer');

function decodeSettings(v: unknown): BackupSettings {
  if (!isObj(v)) bad('settings', 'is missing');
  const color = req(v, 'highlightColor', 'settings', asStr, 'must be text');
  const hex = HEX.exec(color.trim());
  if (!hex) throw new Error('Invalid highlight color');
  return {
    unit: req(v, 'unit', 'settings', oneOf(UNITS), 'is not a known unit'),
    highlightColor: `#${hex[1].toUpperCase()}`,
    weekStart: req(v, 'weekStart', 'settings', oneOf(WEEK_STARTS), 'is not a known weekday'),
    e1rmFormula: req(v, 'e1rmFormula', 'settings', oneOf(FORMULAS), 'is not a known formula'),
    defaultRestSeconds: opt(v, 'defaultRestSeconds', 'settings', asInt, 'must be an integer', 120),
    restTimerEnabled: opt(v, 'restTimerEnabled', 'settings', asBool, 'must be true or false', true),
  };
}

function decode(file: Obj): BackupFile {
  const f = file;
  return {
    format: BACKUP_FORMAT,
    schemaVersion: req(f, 'schemaVersion', '', asInt, 'must be an integer'),
    exportedAt: req(f, 'exportedAt', '', asInstant, 'must be a timestamp'),
    settings: decodeSettings(f.settings),
    muscleGroups: list(f, 'muscleGroups', (o, p) => ({
      id: id(o, p),
      name: req(o, 'name', p, asStr, 'must be text'),
      archived: opt(o, 'archived', p, asBool, 'must be true or false', false),
    })),
    exercises: list(f, 'exercises', (o, p) => ({
      id: id(o, p),
      name: req(o, 'name', p, asStr, 'must be text'),
      notes: opt(o, 'notes', p, asStr, 'must be text', ''),
      oneRmKg: opt(o, 'oneRmKg', p, orNull(asNum), 'must be a number or null', null),
      archived: opt(o, 'archived', p, asBool, 'must be true or false', false),
      type: opt(o, 'type', p, oneOf(TYPES), 'is not a known exercise type', 'COMPOUND'),
    })),
    exerciseMuscles: list(f, 'exerciseMuscles', (o, p) => ({
      exerciseId: req(o, 'exerciseId', p, asInt, 'must be an integer'),
      muscleGroupId: req(o, 'muscleGroupId', p, asInt, 'must be an integer'),
      role: req(o, 'role', p, oneOf(ROLES), 'is not a known role'),
    })),
    templates: list(f, 'templates', (o, p) => ({
      id: id(o, p),
      name: req(o, 'name', p, asStr, 'must be text'),
      archived: opt(o, 'archived', p, asBool, 'must be true or false', false),
    })),
    templateExercises: list(f, 'templateExercises', (o, p) => ({
      id: id(o, p),
      templateId: req(o, 'templateId', p, asInt, 'must be an integer'),
      exerciseId: req(o, 'exerciseId', p, asInt, 'must be an integer'),
      position: req(o, 'position', p, asInt, 'must be an integer'),
      restSeconds: opt(o, 'restSeconds', p, orNull(asInt), 'must be an integer or null', null),
    })),
    templateSets: list(f, 'templateSets', (o, p) => ({
      id: id(o, p),
      templateExerciseId: req(o, 'templateExerciseId', p, asInt, 'must be an integer'),
      position: req(o, 'position', p, asInt, 'must be an integer'),
      reps: req(o, 'reps', p, asInt, 'must be an integer'),
      percentOf1rm: opt(o, 'percentOf1rm', p, orNull(asNum), 'must be a number or null', null),
      isWarmup: opt(o, 'isWarmup', p, asBool, 'must be true or false', false),
    })),
    programs: list(f, 'programs', (o, p) => ({
      id: id(o, p),
      name: req(o, 'name', p, asStr, 'must be text'),
      active: opt(o, 'active', p, asBool, 'must be true or false', false),
      nextPosition: opt(o, 'nextPosition', p, asInt, 'must be an integer', 0),
      archived: opt(o, 'archived', p, asBool, 'must be true or false', false),
    })),
    programSlots: list(f, 'programSlots', (o, p) => ({
      id: id(o, p),
      programId: req(o, 'programId', p, asInt, 'must be an integer'),
      position: req(o, 'position', p, asInt, 'must be an integer'),
      templateId: req(o, 'templateId', p, asInt, 'must be an integer'),
    })),
    sessions: list(f, 'sessions', (o, p) => ({
      id: id(o, p),
      templateId: opt(o, 'templateId', p, orNull(asInt), 'must be an integer or null', null),
      startedAt: req(o, 'startedAt', p, asInstant, 'must be a timestamp'),
      finishedAt: opt(o, 'finishedAt', p, orNull(asInstant), 'must be a timestamp or null', null),
      localDate: req(o, 'localDate', p, asDate, 'must be a date (YYYY-MM-DD)'),
      notes: opt(o, 'notes', p, asStr, 'must be text', ''),
    })),
    sessionExercises: list(f, 'sessionExercises', (o, p) => ({
      id: id(o, p),
      sessionId: req(o, 'sessionId', p, asInt, 'must be an integer'),
      exerciseId: req(o, 'exerciseId', p, asInt, 'must be an integer'),
      position: req(o, 'position', p, asInt, 'must be an integer'),
      restSeconds: opt(o, 'restSeconds', p, orNull(asInt), 'must be an integer or null', null),
    })),
    sets: list(f, 'sets', (o, p) => ({
      id: id(o, p),
      sessionExerciseId: req(o, 'sessionExerciseId', p, asInt, 'must be an integer'),
      position: req(o, 'position', p, asInt, 'must be an integer'),
      weightKg: opt(o, 'weightKg', p, orNull(asNum), 'must be a number or null', null),
      reps: req(o, 'reps', p, asInt, 'must be an integer'),
      rpe: opt(o, 'rpe', p, orNull(asNum), 'must be a number or null', null),
      isWarmup: opt(o, 'isWarmup', p, asBool, 'must be true or false', false),
      isCompleted: opt(o, 'isCompleted', p, asBool, 'must be true or false', false),
    })),
    bodyweightEntries: list(f, 'bodyweightEntries', (o, p) => ({
      id: id(o, p),
      localDate: req(o, 'localDate', p, asDate, 'must be a date (YYYY-MM-DD)'),
      measuredAt: req(o, 'measuredAt', p, asInstant, 'must be a timestamp'),
      weightKg: req(o, 'weightKg', p, asNum, 'must be a number'),
      note: opt(o, 'note', p, orNull(asStr), 'must be text or null', null),
    })),
  };
}

// Files before schema 3 carry no exercise type, so each exercise gets the default from its name.
function upgradeV2ToV3(file: BackupFile): BackupFile {
  return {
    ...file,
    schemaVersion: 3,
    exercises: file.exercises.map((e) => ({ ...e, type: guessExerciseType(e.name) })),
  };
}

// Each schema bump gets a step here, applied in order from the file's version.
function upgrade(file: BackupFile): BackupFile {
  let f = file;
  // v1 -> v2 only added the rest fields, which have decode defaults.
  if (f.schemaVersion < 2) f = { ...f, schemaVersion: 2 };
  if (f.schemaVersion < 3) f = upgradeV2ToV3(f);
  return f;
}

function validate(f: BackupFile): void {
  const fail = (msg: string): never => {
    throw new Error(`Invalid backup: ${msg}`);
  };
  const uniqueIds = <T>(name: string, rows: T[], idOf: (r: T) => number): Set<number> => {
    const ids = rows.map(idOf);
    if (ids.some((i) => i <= 0)) fail(`${name} has an invalid id`);
    const set = new Set(ids);
    if (set.size !== ids.length) fail(`duplicate id in ${name}`);
    return set;
  };
  const uniqueNames = (name: string, names: string[]) => {
    if (names.some((n) => n.trim() === '')) fail(`${name} has an empty name`);
    if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) fail(`duplicate name in ${name}`);
  };

  const muscles = uniqueIds('muscleGroups', f.muscleGroups, (r) => r.id);
  const exercises = uniqueIds('exercises', f.exercises, (r) => r.id);
  const templates = uniqueIds('templates', f.templates, (r) => r.id);
  const templateExercises = uniqueIds('templateExercises', f.templateExercises, (r) => r.id);
  uniqueIds('templateSets', f.templateSets, (r) => r.id);
  const programs = uniqueIds('programs', f.programs, (r) => r.id);
  uniqueIds('programSlots', f.programSlots, (r) => r.id);
  const sessions = uniqueIds('sessions', f.sessions, (r) => r.id);
  const sessionExercises = uniqueIds('sessionExercises', f.sessionExercises, (r) => r.id);
  uniqueIds('sets', f.sets, (r) => r.id);
  uniqueIds('bodyweightEntries', f.bodyweightEntries, (r) => r.id);

  uniqueNames('muscleGroups', f.muscleGroups.map((r) => r.name));
  uniqueNames('exercises', f.exercises.map((r) => r.name));
  uniqueNames('templates', f.templates.map((r) => r.name));

  const pairs = f.exerciseMuscles.map((r) => `${r.exerciseId}:${r.muscleGroupId}`);
  if (new Set(pairs).size !== pairs.length) fail('duplicate exercise muscle mapping');
  for (const r of f.exerciseMuscles) {
    if (!exercises.has(r.exerciseId) || !muscles.has(r.muscleGroupId)) fail('exercise muscle mapping points nowhere');
  }
  for (const r of f.templateExercises) {
    if (!templates.has(r.templateId) || !exercises.has(r.exerciseId)) fail('template exercise points nowhere');
  }
  for (const r of f.templateSets) {
    if (!templateExercises.has(r.templateExerciseId)) fail('template set points nowhere');
  }
  for (const r of f.programSlots) {
    if (!programs.has(r.programId) || !templates.has(r.templateId)) fail('program slot points nowhere');
  }
  for (const r of f.sessions) {
    if (r.templateId !== null && !templates.has(r.templateId)) fail('session template points nowhere');
  }
  for (const r of f.sessionExercises) {
    if (!sessions.has(r.sessionId) || !exercises.has(r.exerciseId)) fail('session exercise points nowhere');
  }
  for (const r of f.sets) {
    if (!sessionExercises.has(r.sessionExerciseId)) fail('set points nowhere');
  }
  if (f.sessions.filter((s) => s.finishedAt === null).length > 1) fail('more than one session in progress');
  if (f.programs.filter((p) => p.active).length > 1) fail('more than one active program');
  const dates = f.bodyweightEntries.map((e) => e.localDate);
  if (new Set(dates).size !== dates.length) fail('two bodyweight entries on one day');
}

// Reads and validates the whole file, upgrading older schemas; nothing is written.
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    throw new Error('Not a valid Stracker backup');
  }
  if (!isObj(raw)) throw new Error('Not a valid Stracker backup');
  if (raw.format !== BACKUP_FORMAT) throw new Error('Not a Stracker backup');
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) throw new Error('Not a valid Stracker backup');
  if (version > CURRENT_BACKUP_SCHEMA) {
    throw new Error(`This backup is from a newer app version (schema ${version}); update the app first`);
  }
  if (version < 1) throw new Error(`Unknown schema version ${version}`);
  let file: BackupFile;
  try {
    file = decode(raw);
  } catch (e) {
    if (e instanceof DecodeError) throw new Error(`Not a valid Stracker backup (${e.message})`);
    throw e;
  }
  const upgraded = upgrade(file);
  validate(upgraded);
  return upgraded;
}

export function backupFileName(date: string): string {
  return `stracker-backup-${date}.json`;
}

export function rowsToBackup(
  rows: BackupRows,
  settings: Settings | BackupSettings,
  exportedAt: Date = new Date(),
): BackupFile {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: CURRENT_BACKUP_SCHEMA,
    exportedAt: exportedAt.toISOString(),
    settings: {
      unit: settings.unit,
      highlightColor: settings.highlightColor,
      weekStart: settings.weekStart,
      e1rmFormula: settings.e1rmFormula,
      defaultRestSeconds: settings.defaultRestSeconds,
      restTimerEnabled: settings.restTimerEnabled,
    },
    muscleGroups: rows.muscleGroups,
    exercises: rows.exercises,
    exerciseMuscles: rows.exerciseMuscles,
    templates: rows.templates,
    templateExercises: rows.templateExercises,
    templateSets: rows.templateSets,
    programs: rows.programs,
    programSlots: rows.programSlots,
    sessions: rows.sessions.map((s) => ({
      ...s,
      startedAt: new Date(s.startedAt).toISOString(),
      finishedAt: s.finishedAt === null ? null : new Date(s.finishedAt).toISOString(),
    })),
    sessionExercises: rows.sessionExercises,
    sets: rows.sets,
    bodyweightEntries: rows.bodyweightEntries.map((e) => ({ ...e, measuredAt: new Date(e.measuredAt).toISOString() })),
  };
}

export function backupToRows(file: BackupFile): ParsedBackup {
  return {
    settings: file.settings,
    rows: {
      muscleGroups: file.muscleGroups,
      exercises: file.exercises,
      exerciseMuscles: file.exerciseMuscles,
      templates: file.templates,
      templateExercises: file.templateExercises,
      templateSets: file.templateSets,
      programs: file.programs,
      programSlots: file.programSlots,
      sessions: file.sessions.map((s) => ({
        ...s,
        startedAt: Date.parse(s.startedAt),
        finishedAt: s.finishedAt === null ? null : Date.parse(s.finishedAt),
      })),
      sessionExercises: file.sessionExercises,
      sets: file.sets,
      bodyweightEntries: file.bodyweightEntries.map((e) => ({ ...e, measuredAt: Date.parse(e.measuredAt) })),
    },
  };
}
