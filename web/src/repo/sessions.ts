import { getDb } from '../db/connection';
import type { ExerciseType, ProgramKind, SetEntry, TemplateSet, WeightUnit, WorkoutSession } from '../db/types';
import { startOfWeek, addDays, todayLocal } from '../domain/dates';
import { plannedWeightKg } from '../domain/plannedWeight';
import {
  activeProgramFor, advance as advanceRotation, dayName, governsLift, nextTemplateId as nextRotationTemplateId, plannedBaseKg,
  programMaxes, type ProgramMaxes,
} from './programs';
import { getSettings } from './settings';

export interface SessionExerciseView {
  id: number;
  exerciseId: number;
  name: string;
  type: ExerciseType;
  position: number;
  notes: string;
  sets: SetEntry[];
}

export interface SessionDetail {
  session: WorkoutSession;
  /** The workout's name when the session started; null for freestyle. */
  templateName: string | null;
  /** The program's name when the session started. */
  programName: string | null;
  exercises: SessionExerciseView[];
}

export interface HistoryRow {
  id: number;
  title: string;
  /** The program the workout was part of. */
  programName: string | null;
  localDate: string;
  sets: number;
  volumeKg: number;
  notesLine: string | null;
}

export interface TemplateRef { id: number; name: string }

export interface HomeState {
  programId: number | null;
  programName: string | null;
  /** 1-based slot of `next` in the rotation, 0 without a program. */
  position: number;
  slotCount: number;
  next: TemplateRef | null;
  /** "Week 3 · Day 2" when `next` is a block's slot. */
  blockLabel: string | null;
  /** The active program is a block whose last day is done. */
  blockComplete: boolean;
  others: TemplateRef[];
}

export interface PreviewExercise {
  id: number;
  name: string;
  type: ExerciseType;
  /** What the set percentages apply to: the 1RM, or the program's training max when the template is in the active program. */
  oneRmKg: number | null;
  sets: Pick<TemplateSet, 'reps' | 'repsMax' | 'amrap' | 'percentOf1rm' | 'stepOffset'>[];
}

export interface LastSessionSummary {
  localDate: string;
  startedAt: number;
  finishedAt: number;
  volumeKg: number;
}

export interface WeekSession { id: number; title: string; startedAt: number; finishedAt: number }

export interface WeekDay {
  date: string;
  trained: boolean;
  today: boolean;
  /** Marked as a sick day. */
  sick: boolean;
  /** Finished sessions of the day, oldest first. */
  sessions: WeekSession[];
}

export type SetPatch = Partial<Pick<SetEntry, 'weightKg' | 'reps' | 'rpe' | 'isWarmup' | 'isCompleted'>>;

interface SessionDbRow {
  id: number;
  template_id: number | null;
  program_id: number | null;
  started_at: number;
  finished_at: number | null;
  local_date: string;
  notes: string;
  title: string | null;
  program_name: string | null;
}

interface SetDbRow {
  id: number;
  session_exercise_id: number;
  position: number;
  weight_kg: number | null;
  reps: number;
  rpe: number | null;
  is_warmup: number;
  is_completed: number;
  reps_max: number | null;
  amrap: number;
  rpe_target: number | null;
  optional: number;
  reps_min: number | null;
}

const toSet = (r: SetDbRow): SetEntry => ({
  id: r.id,
  sessionExerciseId: r.session_exercise_id,
  position: r.position,
  weightKg: r.weight_kg,
  reps: r.reps,
  rpe: r.rpe,
  isWarmup: r.is_warmup !== 0,
  isCompleted: r.is_completed !== 0,
  repsMax: r.reps_max,
  amrap: r.amrap !== 0,
  rpeTarget: r.rpe_target,
  optional: r.optional !== 0,
  repsMin: r.reps_min,
});

const toSession = (r: SessionDbRow): WorkoutSession => ({
  id: r.id,
  templateId: r.template_id,
  programId: r.program_id,
  startedAt: r.started_at,
  finishedAt: r.finished_at,
  localDate: r.local_date,
  notes: r.notes,
  title: r.title,
  programName: r.program_name,
});

const WORK_SETS = 's.is_completed = 1 AND s.is_warmup = 0';

function loadDetail(row: SessionDbRow): SessionDetail {
  const db = getDb();
  const exercises = db
    .all<{ id: number; exercise_id: number; name: string; type: ExerciseType; position: number; notes: string }>(
      'SELECT x.id, x.exercise_id, e.name, e.type, x.position, x.notes FROM session_exercise x ' +
        'JOIN exercise e ON e.id = x.exercise_id WHERE x.session_id = ? ORDER BY x.position',
      [row.id],
    )
    .map((x) => ({
      id: x.id,
      exerciseId: x.exercise_id,
      name: x.name,
      type: x.type,
      position: x.position,
      notes: x.notes,
      sets: [] as SetEntry[],
    }));
  const byId = new Map(exercises.map((x) => [x.id, x]));
  const sets = db.all<SetDbRow>(
    'SELECT s.* FROM set_entry s JOIN session_exercise x ON x.id = s.session_exercise_id ' +
      'WHERE x.session_id = ? ORDER BY s.session_exercise_id, s.position',
    [row.id],
  );
  for (const s of sets) byId.get(s.session_exercise_id)?.sets.push(toSet(s));
  return { session: toSession(row), templateName: row.title, programName: row.program_name, exercises };
}

// Queries

export function getSession(id: number): SessionDetail | null {
  const row = getDb().get<SessionDbRow>('SELECT * FROM workout_session WHERE id = ?', [id]);
  return row ? loadDetail(row) : null;
}

function inProgressRow(): SessionDbRow | undefined {
  return getDb().get<SessionDbRow>(
    'SELECT * FROM workout_session WHERE finished_at IS NULL ORDER BY started_at DESC LIMIT 1',
  );
}

export function getInProgressId(): number | null {
  return inProgressRow()?.id ?? null;
}

export function getInProgress(): SessionDetail | null {
  const row = inProgressRow();
  return row ? loadDetail(row) : null;
}

/** Completed sets of an exercise in its most recent finished session that has any, in set order. */
function lastCompletedSets(exerciseId: number): SetEntry[] {
  return getDb()
    .all<SetDbRow>(
      `SELECT s.* FROM set_entry s
       WHERE s.is_completed = 1 AND s.session_exercise_id = (
         SELECT x.id FROM session_exercise x
         JOIN workout_session w ON w.id = x.session_id
         WHERE x.exercise_id = ? AND w.finished_at IS NOT NULL
           AND EXISTS (SELECT 1 FROM set_entry c WHERE c.session_exercise_id = x.id AND c.is_completed = 1)
         ORDER BY w.local_date DESC, w.started_at DESC, x.position DESC
         LIMIT 1
       )
       ORDER BY s.position`,
      [exerciseId],
    )
    .map(toSet);
}

/** "Last:" data for the exercises of a session, by exercise id. */
export function getPreviousSets(sessionId: number): Record<number, SetEntry[]> {
  const ids = getDb().all<{ exercise_id: number }>(
    'SELECT DISTINCT exercise_id FROM session_exercise WHERE session_id = ?',
    [sessionId],
  );
  const result: Record<number, SetEntry[]> = {};
  for (const { exercise_id } of ids) {
    const sets = lastCompletedSets(exercise_id);
    if (sets.length > 0) result[exercise_id] = sets;
  }
  return result;
}

// Lifecycle

// The names are copied, so history keeps them when the workout or program is renamed or deleted.
function newSession(templateId: number | null, programId: number | null = null): number {
  const db = getDb();
  const title = templateId === null
    ? null
    : (db.get<{ name: string }>('SELECT name FROM workout_template WHERE id = ?', [templateId])?.name ?? null);
  const programName = programId === null
    ? null
    : (db.get<{ name: string }>('SELECT name FROM program WHERE id = ?', [programId])?.name ?? null);
  return db.run(
    'INSERT INTO workout_session (template_id, program_id, started_at, finished_at, local_date, notes, title, program_name) ' +
      "VALUES (?, ?, ?, NULL, ?, '', ?, ?)",
    [templateId, programId, Date.now(), todayLocal(), title, programName],
  ).lastInsertRowid;
}

/** Starts a freestyle session, or returns the one already in progress. */
export function startFreestyle(): number {
  const db = getDb();
  return db.tx(() => inProgressRow()?.id ?? newSession(null));
}

interface TemplateExerciseRow {
  id: number;
  exercise_id: number;
  rest_seconds: number | null;
  notes: string;
  type: ExerciseType;
  one_rm_kg: number | null;
}

interface TemplateSetRow {
  reps: number;
  percent_of_1rm: number | null;
  is_warmup: number;
  reps_max: number | null;
  amrap: number;
  rpe_target: number | null;
  optional: number;
  step_offset: number;
}

// Isolation exercises take no rest and no 1RM percentage, even from an old template row that has one.
function copyTemplateExercise(
  sessionId: number,
  position: number,
  te: TemplateExerciseRow,
  unit: WeightUnit,
  program: ProgramMaxes | null,
): void {
  const db = getDb();
  const compound = te.type === 'COMPOUND';
  const sessionExerciseId = db.run(
    'INSERT INTO session_exercise (session_id, exercise_id, position, rest_seconds, notes) VALUES (?, ?, ?, ?, ?)',
    [sessionId, te.exercise_id, position, compound ? te.rest_seconds : null, te.notes],
  ).lastInsertRowid;
  const last = lastCompletedSets(te.exercise_id);
  // A program's weights come from its own maxes, not from the exercise's 1RM.
  const base = plannedBaseKg(program, te.exercise_id, te.one_rm_kg);
  const governed = governsLift(program, te.exercise_id);
  const templateSets = db.all<TemplateSetRow>(
    'SELECT reps, percent_of_1rm, is_warmup, reps_max, amrap, rpe_target, optional, step_offset ' +
      'FROM template_set WHERE template_exercise_id = ? ORDER BY position',
    [te.id],
  );
  templateSets.forEach((ts, i) => {
    const percent = compound ? ts.percent_of_1rm : null;
    let weight: number | null;
    if (percent !== null && base !== null) weight = plannedWeightKg(base, 100, percent, ts.step_offset, unit);
    // A set with a percentage and an empty program max starts without a weight; history is no stand-in for it.
    else if (percent !== null && governed) weight = null;
    else weight = (last[i] ?? last[last.length - 1])?.weightKg ?? null;
    db.run(
      'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed, ' +
        'reps_max, amrap, rpe_target, optional, reps_min) VALUES (?, ?, ?, ?, NULL, ?, 0, ?, ?, ?, ?, ?)',
      [
        sessionExerciseId, i, weight, ts.reps, ts.is_warmup, ts.reps_max, ts.amrap, ts.rpe_target, ts.optional,
        ts.reps_max !== null || ts.amrap !== 0 ? ts.reps : null,
      ],
    );
  });
}

/**
 * Instantiates a template as a new session, or returns the one already in progress. Weights come from the 1RM,
 * except for the next day of the active block and the workouts of the active training cycle, which use the program's maxes.
 */
export function startFromTemplate(templateId: number): number {
  const db = getDb();
  const unit = getSettings().unit;
  return db.tx(() => {
    const existing = inProgressRow();
    if (existing) return existing.id;
    const template = db.get<{ id: number; program_id: number | null }>(
      'SELECT id, program_id FROM workout_template WHERE id = ?',
      [templateId],
    );
    if (!template) return newSession(null);
    const programId = activeProgramFor(templateId);
    // A block's day belongs to its block even when it is not the next one.
    const sessionId = newSession(template.id, programId ?? template.program_id);

    const exercises = db.all<TemplateExerciseRow>(
      'SELECT te.id, te.exercise_id, te.rest_seconds, te.notes, e.type, e.one_rm_kg FROM template_exercise te ' +
        'JOIN exercise e ON e.id = te.exercise_id WHERE te.template_id = ? ORDER BY te.position',
      [templateId],
    );
    const program = programId === null ? null : programMaxes(programId);
    exercises.forEach((te, position) => copyTemplateExercise(sessionId, position, te, unit, program));
    return sessionId;
  });
}

/** Moves the active program's marker to the next slot without doing a workout. */
export function skip(): void {
  advanceRotation();
}

/** Drops the sets that were never ticked, and the exercises left empty by that. */
function discardUnfinishedWork(sessionId: number): void {
  const db = getDb();
  db.run(
    'DELETE FROM set_entry WHERE is_completed = 0 AND session_exercise_id IN ' +
      '(SELECT id FROM session_exercise WHERE session_id = ?)',
    [sessionId],
  );
  db.run(
    'DELETE FROM session_exercise WHERE session_id = ? AND id NOT IN (SELECT session_exercise_id FROM set_entry)',
    [sessionId],
  );
}

/** Deletes uncompleted sets, marks the session finished and advances the rotation if it was the next slot. */
export function finish(sessionId: number): void {
  const db = getDb();
  db.tx(() => {
    const session = db.get<SessionDbRow>('SELECT * FROM workout_session WHERE id = ?', [sessionId]);
    if (!session || session.finished_at !== null) return;
    discardUnfinishedWork(sessionId);
    db.run('UPDATE workout_session SET finished_at = ? WHERE id = ?', [Date.now(), sessionId]);
    if (session.template_id !== null && session.template_id === nextRotationTemplateId()) advanceRotation();
  });
}

// Editing

export function deleteSession(id: number): void {
  getDb().run('DELETE FROM workout_session WHERE id = ?', [id]);
}

export const discard = deleteSession;

export function setNotes(sessionId: number, notes: string): void {
  getDb().run('UPDATE workout_session SET notes = ? WHERE id = ?', [notes, sessionId]);
}

export function addExercise(sessionId: number, exerciseId: number): number {
  const db = getDb();
  return db.tx(() => {
    const session = db.get<{ finished_at: number | null }>('SELECT finished_at FROM workout_session WHERE id = ?', [sessionId]);
    const position = countRows('SELECT COUNT(*) AS n FROM session_exercise WHERE session_id = ?', [sessionId]);
    const seId = db.run(
      'INSERT INTO session_exercise (session_id, exercise_id, position, rest_seconds) VALUES (?, ?, ?, NULL)',
      [sessionId, exerciseId, position],
    ).lastInsertRowid;
    const last = lastCompletedSets(exerciseId).at(-1);
    db.run(
      'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed) ' +
        'VALUES (?, 0, ?, ?, NULL, 0, ?)',
      [seId, last?.weightKg ?? null, last?.reps ?? 0, session?.finished_at != null],
    );
    return seId;
  });
}

/** Swaps the exercise; only a compound exercise keeps the rest time. */
export function replaceExercise(sessionExerciseId: number, exerciseId: number): void {
  const db = getDb();
  db.tx(() => {
    const type = db.get<{ type: ExerciseType }>('SELECT type FROM exercise WHERE id = ?', [exerciseId])?.type;
    db.run(
      'UPDATE session_exercise SET exercise_id = ?, rest_seconds = CASE WHEN ? THEN NULL ELSE rest_seconds END WHERE id = ?',
      [exerciseId, type !== 'COMPOUND', sessionExerciseId],
    );
  });
}

function countRows(sql: string, params: unknown[]): number {
  return getDb().get<{ n: number }>(sql, params)?.n ?? 0;
}

function idsInOrder(table: 'session_exercise' | 'set_entry', parentColumn: string, parentId: number): number[] {
  return getDb()
    .all<{ id: number }>(`SELECT id FROM ${table} WHERE ${parentColumn} = ? ORDER BY position`, [parentId])
    .map((r) => r.id);
}

function renumber(table: 'session_exercise' | 'set_entry', ids: number[]): void {
  const db = getDb();
  ids.forEach((id, position) => db.run(`UPDATE ${table} SET position = ? WHERE id = ?`, [position, id]));
}

export function removeExercise(sessionExerciseId: number): void {
  const db = getDb();
  db.tx(() => {
    const se = db.get<{ session_id: number }>('SELECT session_id FROM session_exercise WHERE id = ?', [sessionExerciseId]);
    if (!se) return;
    db.run('DELETE FROM session_exercise WHERE id = ?', [sessionExerciseId]);
    renumber('session_exercise', idsInOrder('session_exercise', 'session_id', se.session_id));
  });
}

function move(ids: number[], id: number, delta: number): number[] | null {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ids.length) return null;
  const next = [...ids];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

export function moveExercise(sessionExerciseId: number, delta: number): void {
  const db = getDb();
  db.tx(() => {
    const se = db.get<{ session_id: number }>('SELECT session_id FROM session_exercise WHERE id = ?', [sessionExerciseId]);
    if (!se) return;
    const next = move(idsInOrder('session_exercise', 'session_id', se.session_id), sessionExerciseId, delta);
    if (next) renumber('session_exercise', next);
  });
}

/** Adds a set copying the last one; sets added to a finished session count as completed. */
export function addSet(sessionExerciseId: number): number {
  const db = getDb();
  return db.tx(() => {
    const se = db.get<{ finished_at: number | null }>(
      'SELECT w.finished_at FROM session_exercise x JOIN workout_session w ON w.id = x.session_id WHERE x.id = ?',
      [sessionExerciseId],
    );
    if (!se) return 0;
    const sets = db.all<SetDbRow>('SELECT * FROM set_entry WHERE session_exercise_id = ? ORDER BY position', [sessionExerciseId]);
    const last = sets.at(-1);
    return db.run(
      'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed) ' +
        'VALUES (?, ?, ?, ?, NULL, 0, ?)',
      [sessionExerciseId, sets.length, last?.weight_kg ?? null, last?.reps ?? 0, se.finished_at !== null],
    ).lastInsertRowid;
  });
}

export function removeSet(setId: number): void {
  const db = getDb();
  db.tx(() => {
    const set = db.get<{ session_exercise_id: number }>('SELECT session_exercise_id FROM set_entry WHERE id = ?', [setId]);
    if (!set) return;
    db.run('DELETE FROM set_entry WHERE id = ?', [setId]);
    renumber('set_entry', idsInOrder('set_entry', 'session_exercise_id', set.session_exercise_id));
  });
}

export function moveSet(setId: number, delta: number): void {
  const db = getDb();
  db.tx(() => {
    const set = db.get<{ session_exercise_id: number }>('SELECT session_exercise_id FROM set_entry WHERE id = ?', [setId]);
    if (!set) return;
    const next = move(idsInOrder('set_entry', 'session_exercise_id', set.session_exercise_id), setId, delta);
    if (next) renumber('set_entry', next);
  });
}

const SET_COLUMNS = {
  weightKg: 'weight_kg',
  reps: 'reps',
  rpe: 'rpe',
  isWarmup: 'is_warmup',
  isCompleted: 'is_completed',
} as const;

export function updateSet(setId: number, patch: SetPatch): void {
  const clauses: string[] = [];
  const params: unknown[] = [];
  for (const key of Object.keys(SET_COLUMNS) as (keyof typeof SET_COLUMNS)[]) {
    if (!(key in patch)) continue;
    let value: unknown = patch[key];
    if (key === 'reps') value = Math.max(0, Math.trunc(Number(value) || 0));
    if (key === 'rpe' && value !== null) value = Math.min(10, Math.max(1, Number(value)));
    clauses.push(`${SET_COLUMNS[key]} = ?`);
    params.push(value);
  }
  if (clauses.length === 0) return;
  getDb().run(`UPDATE set_entry SET ${clauses.join(', ')} WHERE id = ?`, [...params, setId]);
}

// Home and history queries

export function listHistory(): HistoryRow[] {
  return getDb()
    .all<{
      id: number;
      template_name: string | null;
      program_name: string | null;
      local_date: string;
      notes: string;
      sets: number;
      volume_kg: number;
    }>(
      `SELECT w.id, w.title AS template_name, w.program_name, w.local_date, w.notes,
         (SELECT COUNT(*) FROM set_entry s JOIN session_exercise x ON x.id = s.session_exercise_id
            WHERE x.session_id = w.id AND ${WORK_SETS}) AS sets,
         COALESCE((SELECT SUM(COALESCE(s.weight_kg, 0) * s.reps) FROM set_entry s
            JOIN session_exercise x ON x.id = s.session_exercise_id
            WHERE x.session_id = w.id AND ${WORK_SETS}), 0) AS volume_kg
       FROM workout_session w
       WHERE w.finished_at IS NOT NULL
       ORDER BY w.local_date DESC, w.started_at DESC`,
    )
    .map((r) => ({
      id: r.id,
      title: r.template_name ?? 'Freestyle',
      programName: r.program_name,
      localDate: r.local_date,
      sets: r.sets,
      volumeKg: r.volume_kg,
      notesLine: r.notes.split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? null,
    }));
}

export function getHome(): HomeState {
  const db = getDb();
  const program = db.get<{ id: number; name: string; next_position: number; kind: ProgramKind }>(
    'SELECT id, name, next_position, kind FROM program WHERE active = 1 LIMIT 1',
  );
  const slots = program
    ? db.all<TemplateRef & { week: number | null; label: string | null }>(
        'SELECT t.id, t.name, s.week, s.label FROM program_slot s JOIN workout_template t ON t.id = s.template_id ' +
          'WHERE s.program_id = ? ORDER BY s.position',
        [program.id],
      )
    : [];
  const index = program?.next_position ?? 0;
  const slot = slots[index];
  const next = slot ? { id: slot.id, name: slot.name } : null;
  const block = program?.kind === 'BLOCK';
  const others = db
    .all<TemplateRef>('SELECT id, name FROM workout_template WHERE archived = 0 AND program_id IS NULL ORDER BY name COLLATE NOCASE')
    .filter((t) => t.id !== next?.id);
  return {
    programId: program?.id ?? null,
    programName: program?.name ?? null,
    position: program ? index + 1 : 0,
    slotCount: slots.length,
    next,
    blockLabel: block && slot?.week != null ? `Week ${slot.week} · ${dayName(slots, index)}` : null,
    blockComplete: block && slots.length > 0 && index >= slots.length,
    others,
  };
}

export function getTemplatePreview(templateId: number): PreviewExercise[] {
  const db = getDb();
  const programId = activeProgramFor(templateId);
  const program = programId === null ? null : programMaxes(programId);
  return db
    .all<{ id: number; exercise_id: number; name: string; type: ExerciseType; one_rm_kg: number | null }>(
      'SELECT te.id, te.exercise_id, e.name, e.type, e.one_rm_kg FROM template_exercise te ' +
        'JOIN exercise e ON e.id = te.exercise_id WHERE te.template_id = ? ORDER BY te.position',
      [templateId],
    )
    .map((te) => ({
      id: te.id,
      name: te.name,
      type: te.type,
      oneRmKg: plannedBaseKg(program, te.exercise_id, te.one_rm_kg),
      sets: db
        .all<{ reps: number; reps_max: number | null; amrap: number; percent_of_1rm: number | null; step_offset: number }>(
          'SELECT reps, reps_max, amrap, percent_of_1rm, step_offset FROM template_set WHERE template_exercise_id = ? ORDER BY position',
          [te.id],
        )
        .map((s) => ({
          reps: s.reps,
          repsMax: s.reps_max,
          amrap: s.amrap !== 0,
          percentOf1rm: s.percent_of_1rm,
          stepOffset: s.step_offset,
        })),
    }));
}

/** The most recent finished session started from the template, with its completed working-set volume. */
export function getLastFromTemplate(templateId: number): LastSessionSummary | null {
  const row = getDb().get<{ local_date: string; started_at: number; finished_at: number; volume_kg: number }>(
    `SELECT w.local_date, w.started_at, w.finished_at,
       COALESCE((SELECT SUM(COALESCE(s.weight_kg, 0) * s.reps) FROM set_entry s
          JOIN session_exercise x ON x.id = s.session_exercise_id
          WHERE x.session_id = w.id AND ${WORK_SETS}), 0) AS volume_kg
     FROM workout_session w
     WHERE w.template_id = ? AND w.finished_at IS NOT NULL
     ORDER BY w.local_date DESC, w.started_at DESC LIMIT 1`,
    [templateId],
  );
  return row
    ? { localDate: row.local_date, startedAt: row.started_at, finishedAt: row.finished_at, volumeKg: row.volume_kg }
    : null;
}

/** The current week from the week start setting, with the days that have a finished session. */
export function getWeek(): WeekDay[] {
  const today = todayLocal();
  const start = startOfWeek(today, getSettings().weekStart);
  const byDate = new Map<string, WeekSession[]>();
  const rows = getDb().all<{ id: number; local_date: string; started_at: number; finished_at: number; name: string | null }>(
    `SELECT w.id, w.local_date, w.started_at, w.finished_at, w.title AS name
       FROM workout_session w
      WHERE w.finished_at IS NOT NULL AND w.local_date BETWEEN ? AND ?
      ORDER BY w.started_at, w.id`,
    [start, addDays(start, 6)],
  );
  for (const r of rows) {
    const list = byDate.get(r.local_date) ?? [];
    list.push({ id: r.id, title: r.name ?? 'Freestyle', startedAt: r.started_at, finishedAt: r.finished_at });
    byDate.set(r.local_date, list);
  }
  const sick = new Set(
    getDb()
      .all<{ local_date: string }>('SELECT local_date FROM sick_day WHERE local_date BETWEEN ? AND ?', [start, addDays(start, 6)])
      .map((r) => r.local_date),
  );
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const sessions = byDate.get(date) ?? [];
    return { date, trained: sessions.length > 0, today: date === today, sick: sick.has(date), sessions };
  });
}
