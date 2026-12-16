import { DEFAULT_SETTINGS } from '../db/types';
import type { OutfitId } from '../domain/rewards';
import type {
  BodyweightEntry, E1rmFormulaId, Exercise, ExerciseMuscle, ExerciseType, MuscleGroup, MuscleRole, Program,
  ProgramKind, ProgramMax, ProgramSlot, ProgramWeek, SessionExercise, SetEntry, Settings, TemplateExercise, TemplateSet, WeekStart, WeightUnit,
  WorkoutSession, WorkoutTemplate,
} from '../db/types';
import { guessExerciseType } from '../domain/exerciseType';
import { FINISH_IDS, OUTFIT_IDS, THEME_IDS, TITLE_IDS } from '../domain/rewards';

export const BACKUP_FORMAT = 'stracker-backup';
export const CURRENT_BACKUP_SCHEMA = 7;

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
  programMaxes: ProgramMax[];
  programWeeks: ProgramWeek[];
  sessions: BackupSession[];
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
  bodyweightEntries: BackupBodyweight[];
  /** Dates marked as sick days. */
  sickDays: string[];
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
  programMaxes: ProgramMax[];
  programWeeks: ProgramWeek[];
  sessions: WorkoutSession[];
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
  bodyweightEntries: BodyweightEntry[];
  sickDays: string[];
}

export interface ParsedBackup {
  settings: BackupSettings;
  rows: BackupRows;
}

const UNITS: WeightUnit[] = ['KG', 'LB'];
const WEEK_STARTS: WeekStart[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const FORMULAS: E1rmFormulaId[] = ['EPLEY'];
const TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION', 'BODYWEIGHT'];
const ROLES: MuscleRole[] = ['PRIMARY', 'SECONDARY'];
const PROGRAM_KINDS: ProgramKind[] = ['ROTATION', 'BLOCK'];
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
const asOutfits = (v: unknown) =>
  Array.isArray(v) && v.every((o) => OUTFIT_IDS.includes(o as never)) ? [...new Set(v as OutfitId[])] : undefined;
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

// Files before schema 6 have no sick days, so a missing list is empty.
function dateList(file: Obj, key: string): string[] {
  const v = file[key];
  if (v === undefined) return [];
  if (!Array.isArray(v)) bad(key, 'must be a list');
  return v.map((item, i) => asDate(item) ?? bad(`${key}[${i}]`, DATE_TEXT));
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
    title: opt(v, 'title', 'settings', oneOf([...TITLE_IDS]), 'is not a known title', DEFAULT_SETTINGS.title),
    outfits: opt(v, 'outfits', 'settings', asOutfits, 'must be a list of known outfits', [...DEFAULT_SETTINGS.outfits]),
    finish: opt(v, 'finish', 'settings', orNull(oneOf([...FINISH_IDS])), 'is not a known finish', DEFAULT_SETTINGS.finish),
    theme: opt(v, 'theme', 'settings', oneOf([...THEME_IDS]), 'is not a known theme', DEFAULT_SETTINGS.theme),
  };
}

const INT = 'must be an integer';
const TEXT = 'must be text';
const BOOL = 'must be true or false';
const TIMESTAMP = 'must be a timestamp';
const DATE_TEXT = 'must be a date (YYYY-MM-DD)';

const decodeMuscleGroup = (o: Obj, p: string): MuscleGroup => ({
  id: id(o, p),
  name: req(o, 'name', p, asStr, TEXT),
  archived: opt(o, 'archived', p, asBool, BOOL, false),
});

const decodeExercise = (o: Obj, p: string): Exercise => ({
  id: id(o, p),
  name: req(o, 'name', p, asStr, TEXT),
  notes: opt(o, 'notes', p, asStr, TEXT, ''),
  oneRmKg: opt(o, 'oneRmKg', p, orNull(asNum), 'must be a number or null', null),
  archived: opt(o, 'archived', p, asBool, BOOL, false),
  type: opt(o, 'type', p, oneOf(TYPES), 'is not a known exercise type', 'COMPOUND'),
});

const decodeExerciseMuscle = (o: Obj, p: string): ExerciseMuscle => ({
  exerciseId: req(o, 'exerciseId', p, asInt, INT),
  muscleGroupId: req(o, 'muscleGroupId', p, asInt, INT),
  role: req(o, 'role', p, oneOf(ROLES), 'is not a known role'),
});

const decodeTemplate = (o: Obj, p: string): WorkoutTemplate => ({
  id: id(o, p),
  name: req(o, 'name', p, asStr, TEXT),
  archived: opt(o, 'archived', p, asBool, BOOL, false),
  programId: opt(o, 'programId', p, orNull(asInt), 'must be an integer or null', null),
});

const decodeTemplateExercise = (o: Obj, p: string): TemplateExercise => ({
  id: id(o, p),
  templateId: req(o, 'templateId', p, asInt, INT),
  exerciseId: req(o, 'exerciseId', p, asInt, INT),
  position: req(o, 'position', p, asInt, INT),
  restSeconds: opt(o, 'restSeconds', p, orNull(asInt), 'must be an integer or null', null),
  notes: opt(o, 'notes', p, asStr, TEXT, ''),
});

const decodeTemplateSet = (o: Obj, p: string): TemplateSet => ({
  id: id(o, p),
  templateExerciseId: req(o, 'templateExerciseId', p, asInt, INT),
  position: req(o, 'position', p, asInt, INT),
  reps: req(o, 'reps', p, asInt, INT),
  percentOf1rm: opt(o, 'percentOf1rm', p, orNull(asNum), 'must be a number or null', null),
  isWarmup: opt(o, 'isWarmup', p, asBool, BOOL, false),
  repsMax: opt(o, 'repsMax', p, orNull(asInt), 'must be an integer or null', null),
  amrap: opt(o, 'amrap', p, asBool, BOOL, false),
  rpeTarget: opt(o, 'rpeTarget', p, orNull(asNum), 'must be a number or null', null),
  optional: opt(o, 'optional', p, asBool, BOOL, false),
  stepOffset: opt(o, 'stepOffset', p, asInt, INT, 0),
});

const decodeProgram = (o: Obj, p: string): Program => ({
  id: id(o, p),
  name: req(o, 'name', p, asStr, TEXT),
  active: opt(o, 'active', p, asBool, BOOL, false),
  nextPosition: opt(o, 'nextPosition', p, asInt, INT, 0),
  archived: opt(o, 'archived', p, asBool, BOOL, false),
  kind: opt(o, 'kind', p, oneOf(PROGRAM_KINDS), 'is not a known program kind', 'ROTATION'),
  trainingMaxPercent: opt(o, 'trainingMaxPercent', p, asNum, 'must be a number', 100),
  notes: opt(o, 'notes', p, asStr, TEXT, ''),
});

const decodeProgramSlot = (o: Obj, p: string): ProgramSlot => ({
  id: id(o, p),
  programId: req(o, 'programId', p, asInt, INT),
  position: req(o, 'position', p, asInt, INT),
  templateId: req(o, 'templateId', p, asInt, INT),
  week: opt(o, 'week', p, orNull(asInt), 'must be an integer or null', null),
  label: opt(o, 'label', p, orNull(asStr), 'must be text or null', null),
});

const decodeProgramMax = (o: Obj, p: string): ProgramMax => ({
  programId: req(o, 'programId', p, asInt, INT),
  exerciseId: req(o, 'exerciseId', p, asInt, INT),
  maxKg: opt(o, 'maxKg', p, orNull(asNum), 'must be a number or null', null),
});

const decodeProgramWeek = (o: Obj, p: string): ProgramWeek => ({
  programId: req(o, 'programId', p, asInt, INT),
  week: req(o, 'week', p, asInt, INT),
  name: req(o, 'name', p, asStr, TEXT),
});

const decodeSession = (o: Obj, p: string): BackupSession => ({
  id: id(o, p),
  templateId: opt(o, 'templateId', p, orNull(asInt), 'must be an integer or null', null),
  programId: opt(o, 'programId', p, orNull(asInt), 'must be an integer or null', null),
  startedAt: req(o, 'startedAt', p, asInstant, TIMESTAMP),
  finishedAt: opt(o, 'finishedAt', p, orNull(asInstant), 'must be a timestamp or null', null),
  localDate: req(o, 'localDate', p, asDate, DATE_TEXT),
  notes: opt(o, 'notes', p, asStr, TEXT, ''),
  title: opt(o, 'title', p, orNull(asStr), 'must be text or null', null),
  programName: opt(o, 'programName', p, orNull(asStr), 'must be text or null', null),
});

const decodeSessionExercise = (o: Obj, p: string): SessionExercise => ({
  id: id(o, p),
  sessionId: req(o, 'sessionId', p, asInt, INT),
  exerciseId: req(o, 'exerciseId', p, asInt, INT),
  position: req(o, 'position', p, asInt, INT),
  restSeconds: opt(o, 'restSeconds', p, orNull(asInt), 'must be an integer or null', null),
  notes: opt(o, 'notes', p, asStr, TEXT, ''),
});

const decodeSet = (o: Obj, p: string): SetEntry => ({
  id: id(o, p),
  sessionExerciseId: req(o, 'sessionExerciseId', p, asInt, INT),
  position: req(o, 'position', p, asInt, INT),
  weightKg: opt(o, 'weightKg', p, orNull(asNum), 'must be a number or null', null),
  reps: req(o, 'reps', p, asInt, INT),
  rpe: opt(o, 'rpe', p, orNull(asNum), 'must be a number or null', null),
  isWarmup: opt(o, 'isWarmup', p, asBool, BOOL, false),
  isCompleted: opt(o, 'isCompleted', p, asBool, BOOL, false),
  repsMax: opt(o, 'repsMax', p, orNull(asInt), 'must be an integer or null', null),
  amrap: opt(o, 'amrap', p, asBool, BOOL, false),
  rpeTarget: opt(o, 'rpeTarget', p, orNull(asNum), 'must be a number or null', null),
  optional: opt(o, 'optional', p, asBool, BOOL, false),
  repsMin: opt(o, 'repsMin', p, orNull(asInt), 'must be an integer or null', null),
});

const decodeBodyweight = (o: Obj, p: string): BackupBodyweight => ({
  id: id(o, p),
  localDate: req(o, 'localDate', p, asDate, DATE_TEXT),
  measuredAt: req(o, 'measuredAt', p, asInstant, TIMESTAMP),
  weightKg: req(o, 'weightKg', p, asNum, 'must be a number'),
  note: opt(o, 'note', p, orNull(asStr), 'must be text or null', null),
});

function decode(f: Obj): BackupFile {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: req(f, 'schemaVersion', '', asInt, INT),
    exportedAt: req(f, 'exportedAt', '', asInstant, TIMESTAMP),
    settings: decodeSettings(f.settings),
    muscleGroups: list(f, 'muscleGroups', decodeMuscleGroup),
    exercises: list(f, 'exercises', decodeExercise),
    exerciseMuscles: list(f, 'exerciseMuscles', decodeExerciseMuscle),
    templates: list(f, 'templates', decodeTemplate),
    templateExercises: list(f, 'templateExercises', decodeTemplateExercise),
    templateSets: list(f, 'templateSets', decodeTemplateSet),
    programs: list(f, 'programs', decodeProgram),
    programSlots: list(f, 'programSlots', decodeProgramSlot),
    programMaxes: list(f, 'programMaxes', decodeProgramMax),
    programWeeks: list(f, 'programWeeks', decodeProgramWeek),
    sessions: list(f, 'sessions', decodeSession),
    sessionExercises: list(f, 'sessionExercises', decodeSessionExercise),
    sets: list(f, 'sets', decodeSet),
    bodyweightEntries: list(f, 'bodyweightEntries', decodeBodyweight),
    sickDays: dateList(f, 'sickDays'),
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

// Files before schema 5 do not say which program a session belongs to: it gets the program that owns its workout,
// or the only program the workout sits in.
function upgradeV4ToV5(file: BackupFile): BackupFile {
  const owner = new Map(file.templates.map((t) => [t.id, t.programId]));
  const placedIn = new Map<number, Set<number>>();
  for (const s of file.programSlots) placedIn.set(s.templateId, (placedIn.get(s.templateId) ?? new Set<number>()).add(s.programId));
  const programOf = (templateId: number | null): number | null => {
    if (templateId === null) return null;
    const programs = placedIn.get(templateId);
    return owner.get(templateId) ?? (programs?.size === 1 ? [...programs][0] : null);
  };
  return { ...file, schemaVersion: 5, sessions: file.sessions.map((s) => ({ ...s, programId: programOf(s.templateId) })) };
}

// Files before schema 7 do not copy the names into the session: it takes them from the workout and program it
// refers to, as migration 7 does.
function upgradeV6ToV7(file: BackupFile): BackupFile {
  const templates = new Map(file.templates.map((t) => [t.id, t.name]));
  const programs = new Map(file.programs.map((p) => [p.id, p.name]));
  return {
    ...file,
    schemaVersion: 7,
    sessions: file.sessions.map((s) => ({
      ...s,
      title: s.templateId === null ? null : (templates.get(s.templateId) ?? null),
      programName: s.programId === null ? null : (programs.get(s.programId) ?? null),
    })),
  };
}

// Each schema bump gets a step here, applied in order from the file's version.
function upgrade(file: BackupFile): BackupFile {
  let f = file;
  // v1 -> v2 only added the rest fields, which have decode defaults.
  if (f.schemaVersion < 2) f = { ...f, schemaVersion: 2 };
  if (f.schemaVersion < 3) f = upgradeV2ToV3(f);
  // v3 -> v4 only added fields and the program maxes list, which have decode defaults.
  if (f.schemaVersion < 4) f = { ...f, schemaVersion: 4 };
  if (f.schemaVersion < 5) f = upgradeV4ToV5(f);
  // v5 -> v6 only added the sick days list, which decodes to empty.
  if (f.schemaVersion < 6) f = { ...f, schemaVersion: 6 };
  if (f.schemaVersion < 7) f = upgradeV6ToV7(f);
  return f;
}

function fail(message: string): never {
  throw new Error(`Invalid backup: ${message}`);
}

function uniqueIds<T>(name: string, rows: T[], idOf: (r: T) => number): Set<number> {
  const ids = rows.map(idOf);
  if (ids.some((i) => i <= 0)) fail(`${name} has an invalid id`);
  const set = new Set(ids);
  if (set.size !== ids.length) fail(`duplicate id in ${name}`);
  return set;
}

// `scopes` (one per name) makes a name unique only within its scope, like a program's own templates.
function uniqueNames(name: string, names: string[], scopes?: (number | null)[]): void {
  if (names.some((n) => n.trim() === '')) fail(`${name} has an empty name`);
  const keys = names.map((n, i) => `${scopes?.[i] ?? 0}:${n.toLowerCase()}`);
  if (new Set(keys).size !== keys.length) fail(`duplicate name in ${name}`);
}

interface IdSets {
  muscles: Set<number>;
  exercises: Set<number>;
  templates: Set<number>;
  templateExercises: Set<number>;
  programs: Set<number>;
  sessions: Set<number>;
  sessionExercises: Set<number>;
}

function validateIds(f: BackupFile): IdSets {
  const ids: IdSets = {
    muscles: uniqueIds('muscleGroups', f.muscleGroups, (r) => r.id),
    exercises: uniqueIds('exercises', f.exercises, (r) => r.id),
    templates: uniqueIds('templates', f.templates, (r) => r.id),
    templateExercises: uniqueIds('templateExercises', f.templateExercises, (r) => r.id),
    programs: uniqueIds('programs', f.programs, (r) => r.id),
    sessions: uniqueIds('sessions', f.sessions, (r) => r.id),
    sessionExercises: uniqueIds('sessionExercises', f.sessionExercises, (r) => r.id),
  };
  uniqueIds('templateSets', f.templateSets, (r) => r.id);
  uniqueIds('programSlots', f.programSlots, (r) => r.id);
  uniqueIds('sets', f.sets, (r) => r.id);
  uniqueIds('bodyweightEntries', f.bodyweightEntries, (r) => r.id);
  return ids;
}

function validateNames(f: BackupFile): void {
  uniqueNames('muscleGroups', f.muscleGroups.map((r) => r.name));
  uniqueNames('exercises', f.exercises.map((r) => r.name));
  uniqueNames('templates', f.templates.map((r) => r.name), f.templates.map((r) => r.programId));
}

function validateProgramMaxes(f: BackupFile, ids: IdSets): void {
  for (const r of f.programMaxes) {
    if (!ids.programs.has(r.programId) || !ids.exercises.has(r.exerciseId)) fail('program max points nowhere');
  }
  const pairs = f.programMaxes.map((r) => `${r.programId}:${r.exerciseId}`);
  if (new Set(pairs).size !== pairs.length) fail('duplicate program max');
}

function validateProgramWeeks(f: BackupFile, ids: IdSets): void {
  for (const r of f.programWeeks) {
    if (!ids.programs.has(r.programId)) fail('program week points nowhere');
    if (r.week < 1) fail('program week number must be at least 1');
  }
  const pairs = f.programWeeks.map((r) => `${r.programId}:${r.week}`);
  if (new Set(pairs).size !== pairs.length) fail('duplicate program week');
}

function validateReferences(f: BackupFile, ids: IdSets): void {
  const pairs = f.exerciseMuscles.map((r) => `${r.exerciseId}:${r.muscleGroupId}`);
  if (new Set(pairs).size !== pairs.length) fail('duplicate exercise muscle mapping');
  for (const r of f.exerciseMuscles) {
    if (!ids.exercises.has(r.exerciseId) || !ids.muscles.has(r.muscleGroupId)) fail('exercise muscle mapping points nowhere');
  }
  for (const r of f.templates) {
    if (r.programId !== null && !ids.programs.has(r.programId)) fail('template owner points nowhere');
  }
  for (const r of f.templateExercises) {
    if (!ids.templates.has(r.templateId) || !ids.exercises.has(r.exerciseId)) fail('template exercise points nowhere');
  }
  for (const r of f.templateSets) {
    if (!ids.templateExercises.has(r.templateExerciseId)) fail('template set points nowhere');
  }
  for (const r of f.programSlots) {
    if (!ids.programs.has(r.programId) || !ids.templates.has(r.templateId)) fail('program slot points nowhere');
  }
  const blocks = new Set(f.programs.filter((p) => p.kind === 'BLOCK').map((p) => p.id));
  for (const r of f.programSlots) {
    if (blocks.has(r.programId) && r.week === null) fail('block program slot has no week');
  }
  validateProgramMaxes(f, ids);
  validateProgramWeeks(f, ids);
  for (const r of f.sessions) {
    if (r.templateId !== null && !ids.templates.has(r.templateId)) fail('session template points nowhere');
    if (r.programId !== null && !ids.programs.has(r.programId)) fail('session program points nowhere');
  }
  for (const r of f.sessionExercises) {
    if (!ids.sessions.has(r.sessionId) || !ids.exercises.has(r.exerciseId)) fail('session exercise points nowhere');
  }
  for (const r of f.sets) {
    if (!ids.sessionExercises.has(r.sessionExerciseId)) fail('set points nowhere');
  }
}

function validateSingletons(f: BackupFile): void {
  if (f.sessions.filter((s) => s.finishedAt === null).length > 1) fail('more than one session in progress');
  if (f.programs.filter((p) => p.active).length > 1) fail('more than one active program');
  const dates = f.bodyweightEntries.map((e) => e.localDate);
  if (new Set(dates).size !== dates.length) fail('two bodyweight entries on one day');
  if (new Set(f.sickDays).size !== f.sickDays.length) fail('a sick day listed twice');
}

function validate(f: BackupFile): void {
  const ids = validateIds(f);
  validateNames(f);
  validateReferences(f, ids);
  validateSingletons(f);
}

// Reads and validates the whole file, upgrading older schemas; nothing is written.
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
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
    if (e instanceof DecodeError) throw new Error(`Not a valid Stracker backup (${e.message})`, { cause: e });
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
      title: settings.title,
      outfits: settings.outfits,
      finish: settings.finish,
      theme: settings.theme,
    },
    muscleGroups: rows.muscleGroups,
    exercises: rows.exercises,
    exerciseMuscles: rows.exerciseMuscles,
    templates: rows.templates,
    templateExercises: rows.templateExercises,
    templateSets: rows.templateSets,
    programs: rows.programs,
    programSlots: rows.programSlots,
    programMaxes: rows.programMaxes,
    programWeeks: rows.programWeeks,
    sessions: rows.sessions.map((s) => ({
      ...s,
      startedAt: new Date(s.startedAt).toISOString(),
      finishedAt: s.finishedAt === null ? null : new Date(s.finishedAt).toISOString(),
    })),
    sessionExercises: rows.sessionExercises,
    sets: rows.sets,
    bodyweightEntries: rows.bodyweightEntries.map((e) => ({ ...e, measuredAt: new Date(e.measuredAt).toISOString() })),
    sickDays: rows.sickDays,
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
      programMaxes: file.programMaxes,
      programWeeks: file.programWeeks,
      sessions: file.sessions.map((s) => ({
        ...s,
        startedAt: Date.parse(s.startedAt),
        finishedAt: s.finishedAt === null ? null : Date.parse(s.finishedAt),
      })),
      sessionExercises: file.sessionExercises,
      sets: file.sets,
      bodyweightEntries: file.bodyweightEntries.map((e) => ({ ...e, measuredAt: Date.parse(e.measuredAt) })),
      sickDays: file.sickDays,
    },
  };
}
