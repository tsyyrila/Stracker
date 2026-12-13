import { getDb } from '../db/connection';
import type { Db } from '../db/sqlite';
import type { Exercise, ExerciseType, TemplateExercise, TemplateSet, WorkoutTemplate } from '../db/types';
import type { RemoveResult } from './library';
import { activeBlockFor, programMaxBases, removeTemplateFromPrograms, snapshotMaxesForTemplate } from './programs';

export const MAX_ISOLATION_SETS = 20;
const DEFAULT_REPS = 5;

interface TemplateDbRow { id: number; name: string; archived: number; program_id: number | null }
interface TemplateExerciseDbRow {
  id: number;
  template_id: number;
  exercise_id: number;
  position: number;
  rest_seconds: number | null;
  notes: string;
}
interface TemplateSetDbRow {
  id: number;
  template_exercise_id: number;
  position: number;
  reps: number;
  percent_of_1rm: number | null;
  is_warmup: number;
  reps_max: number | null;
  amrap: number;
  rpe_target: number | null;
  optional: number;
  step_offset: number;
}

const toTemplate = (r: TemplateDbRow): WorkoutTemplate => ({
  id: r.id,
  name: r.name,
  archived: r.archived !== 0,
  programId: r.program_id,
});
const toTemplateExercise = (r: TemplateExerciseDbRow): TemplateExercise => ({
  id: r.id,
  templateId: r.template_id,
  exerciseId: r.exercise_id,
  position: r.position,
  restSeconds: r.rest_seconds,
  notes: r.notes,
});
const toSet = (r: TemplateSetDbRow): TemplateSet => ({
  id: r.id,
  templateExerciseId: r.template_exercise_id,
  position: r.position,
  reps: r.reps,
  percentOf1rm: r.percent_of_1rm,
  isWarmup: r.is_warmup !== 0,
  repsMax: r.reps_max,
  amrap: r.amrap !== 0,
  rpeTarget: r.rpe_target,
  optional: r.optional !== 0,
  stepOffset: r.step_offset,
});

export interface TemplateSummary extends WorkoutTemplate { exerciseCount: number; setCount: number }

export interface TemplateExerciseDetail {
  templateExercise: TemplateExercise;
  exercise: Exercise;
  sets: TemplateSet[];
  /** What the set percentages apply to: the exercise's 1RM, or for a block's day its training max. */
  plannedMaxKg: number | null;
}

export interface TemplateDetail {
  template: WorkoutTemplate;
  exercises: TemplateExerciseDetail[];
  /** The training-max percentage of the block the planned weights come from; null when they come from the 1RM. */
  trainingMaxPercent: number | null;
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('The name must not be empty');
  return trimmed;
}

function withUniqueName<T>(name: string, write: () => T): T {
  try {
    return write();
  } catch (e) {
    if (e instanceof Error && /UNIQUE constraint failed/.test(e.message)) {
      throw new Error(`A template named "${name}" already exists`, { cause: e });
    }
    throw e;
  }
}

function isIsolation(db: Db, exerciseId: number): boolean {
  return db.get<{ type: ExerciseType }>('SELECT type FROM exercise WHERE id = ?', [exerciseId])?.type === 'ISOLATION';
}

function setsOf(db: Db, templateExerciseId: number): TemplateSetDbRow[] {
  return db.all<TemplateSetDbRow>('SELECT * FROM template_set WHERE template_exercise_id = ? ORDER BY position', [
    templateExerciseId,
  ]);
}

function exercisesOf(db: Db, templateId: number): TemplateExerciseDbRow[] {
  return db.all<TemplateExerciseDbRow>('SELECT * FROM template_exercise WHERE template_id = ? ORDER BY position', [
    templateId,
  ]);
}

function renumber(db: Db, table: 'template_exercise' | 'template_set', idsInOrder: number[]): void {
  idsInOrder.forEach((id, i) => db.run(`UPDATE ${table} SET position = ? WHERE id = ?`, [i, id]));
}

function reordered(currentIds: number[], idsInOrder: number[]): number[] {
  const known = new Set(currentIds);
  const listed = idsInOrder.filter((id) => known.has(id));
  return [...listed, ...currentIds.filter((id) => !listed.includes(id))];
}

export function listTemplateSummaries(includeArchived = false): TemplateSummary[] {
  return getDb()
    .all<TemplateDbRow & { exercise_count: number; set_count: number }>(
      'SELECT t.*, ' +
        '(SELECT COUNT(*) FROM template_exercise te WHERE te.template_id = t.id) AS exercise_count, ' +
        '(SELECT COUNT(*) FROM template_set ts JOIN template_exercise te ON te.id = ts.template_exercise_id ' +
        'WHERE te.template_id = t.id) AS set_count ' +
        'FROM workout_template t WHERE t.program_id IS NULL AND (t.archived = 0 OR ?) ORDER BY t.name COLLATE NOCASE',
      [includeArchived],
    )
    .map((r) => ({ ...toTemplate(r), exerciseCount: r.exercise_count, setCount: r.set_count }));
}

export function getTemplateDetail(id: number): TemplateDetail | null {
  const db = getDb();
  const row = db.get<TemplateDbRow>('SELECT * FROM workout_template WHERE id = ?', [id]);
  if (!row) return null;

  const setsByExercise = new Map<number, TemplateSet[]>();
  const setRows = db.all<TemplateSetDbRow>(
    'SELECT ts.* FROM template_set ts JOIN template_exercise te ON te.id = ts.template_exercise_id ' +
      'WHERE te.template_id = ? ORDER BY ts.position',
    [id],
  );
  for (const r of setRows) {
    const list = setsByExercise.get(r.template_exercise_id) ?? [];
    list.push(toSet(r));
    setsByExercise.set(r.template_exercise_id, list);
  }

  // Weights come from the owning program, or for a shared template that is the next day of the active block from
  // that block (the same rule as starting it); otherwise from the 1RM.
  const blockId = row.program_id ?? activeBlockFor(id);
  const owner = blockId === null ? null : programMaxBases(blockId);
  const trainingMaxPercent =
    blockId === null
      ? null
      : (db.get<{ tm: number }>('SELECT training_max_percent AS tm FROM program WHERE id = ?', [blockId])?.tm ?? null);
  const exercises = db
    .all<TemplateExerciseDbRow & { ex_name: string; ex_notes: string; ex_one_rm: number | null; ex_archived: number; ex_type: ExerciseType }>(
      'SELECT te.*, e.name AS ex_name, e.notes AS ex_notes, e.one_rm_kg AS ex_one_rm, e.archived AS ex_archived, e.type AS ex_type ' +
        'FROM template_exercise te JOIN exercise e ON e.id = te.exercise_id WHERE te.template_id = ? ORDER BY te.position',
      [id],
    )
    .map((r) => ({
      templateExercise: toTemplateExercise(r),
      exercise: {
        id: r.exercise_id,
        name: r.ex_name,
        notes: r.ex_notes,
        oneRmKg: r.ex_one_rm,
        archived: r.ex_archived !== 0,
        type: r.ex_type,
      },
      sets: setsByExercise.get(r.id) ?? [],
      plannedMaxKg: owner ? (owner.get(r.exercise_id) ?? null) : r.ex_one_rm,
    }));
  return { template: toTemplate(row), exercises, trainingMaxPercent };
}

/** A template owned by `programId` is hidden from the template list and pickers and deleted with the program. */
export function createTemplate(name: string, programId: number | null = null): number {
  const clean = cleanName(name);
  return withUniqueName(clean, () =>
    getDb().run('INSERT INTO workout_template (name, archived, program_id) VALUES (?, 0, ?)', [clean, programId])
      .lastInsertRowid,
  );
}

export function renameTemplate(id: number, name: string): void {
  const clean = cleanName(name);
  withUniqueName(clean, () => getDb().run('UPDATE workout_template SET name = ? WHERE id = ?', [clean, id]));
}

export function setTemplateArchived(id: number, archived: boolean): void {
  getDb().run('UPDATE workout_template SET archived = ? WHERE id = ?', [archived, id]);
}

function freeCopyName(db: Db, sourceName: string): string {
  const taken = new Set(
    db.all<{ name: string }>('SELECT name FROM workout_template WHERE program_id IS NULL').map((r) => r.name),
  );
  let n = 1;
  const candidate = () => (n === 1 ? `${sourceName} (copy)` : `${sourceName} (copy ${n})`);
  while (taken.has(candidate())) n++;
  return candidate();
}

// Isolation exercises never carry rest or percentages, so the copy drops them (and the step offset, which needs one).
function copyExercises(db: Db, source: TemplateDetail, targetTemplateId: number): void {
  for (const te of source.exercises) {
    const isolation = te.exercise.type === 'ISOLATION';
    const teId = db.run(
      'INSERT INTO template_exercise (template_id, exercise_id, position, rest_seconds, notes) VALUES (?, ?, ?, ?, ?)',
      [
        targetTemplateId,
        te.templateExercise.exerciseId,
        te.templateExercise.position,
        isolation ? null : te.templateExercise.restSeconds,
        te.templateExercise.notes,
      ],
    ).lastInsertRowid;
    for (const s of te.sets) {
      db.run(
        'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup, ' +
          'reps_max, amrap, rpe_target, optional, step_offset) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          teId, s.position, s.reps, isolation ? null : s.percentOf1rm, s.isWarmup,
          s.repsMax, s.amrap, s.rpeTarget, s.optional, isolation ? 0 : s.stepOffset,
        ],
      );
    }
  }
}

/** Copies the template with its exercises and sets under a free name ("Name (copy)", "Name (copy 2)", ...). The copy is shared. */
export function duplicateTemplate(id: number, newName?: string): number {
  const db = getDb();
  return db.tx(() => {
    const source = getTemplateDetail(id);
    if (!source) throw new Error(`Template ${id} not found`);
    const name = newName !== undefined ? cleanName(newName) : freeCopyName(db, source.template.name);
    const newId = withUniqueName(name, () =>
      db.run('INSERT INTO workout_template (name, archived) VALUES (?, 0)', [name]).lastInsertRowid,
    );
    copyExercises(db, source, newId);
    return newId;
  });
}

/** Archives when a session was started from the template; otherwise deletes it and its program slots. */
export function removeTemplate(id: number): RemoveResult {
  const db = getDb();
  return db.tx(() => {
    const row = db.get<TemplateDbRow>('SELECT * FROM workout_template WHERE id = ?', [id]);
    if (!row) return 'deleted';
    const refs = db.get<{ n: number }>('SELECT COUNT(*) AS n FROM workout_session WHERE template_id = ?', [id])?.n ?? 0;
    if (refs > 0) {
      db.run('UPDATE workout_template SET archived = 1 WHERE id = ?', [id]);
      return 'archived';
    }
    removeTemplateFromPrograms(id);
    db.run('DELETE FROM workout_template WHERE id = ?', [id]);
    return 'deleted';
  });
}

/** Appends the exercise with one starter set of 5 reps; returns the template exercise id. */
export function addExercise(templateId: number, exerciseId: number): number {
  const db = getDb();
  return db.tx(() => {
    const position = exercisesOf(db, templateId).length;
    const teId = db.run(
      'INSERT INTO template_exercise (template_id, exercise_id, position, rest_seconds) VALUES (?, ?, ?, NULL)',
      [templateId, exerciseId, position],
    ).lastInsertRowid;
    db.run(
      'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup) VALUES (?, 0, ?, NULL, 0)',
      [teId, DEFAULT_REPS],
    );
    snapshotMaxesForTemplate(templateId);
    return teId;
  });
}

export function replaceExercise(templateExerciseId: number, exerciseId: number): void {
  const db = getDb();
  db.tx(() => {
    const te = db.get<TemplateExerciseDbRow>('SELECT * FROM template_exercise WHERE id = ?', [templateExerciseId]);
    if (!te) return;
    if (isIsolation(db, exerciseId)) {
      db.run('UPDATE template_exercise SET exercise_id = ?, rest_seconds = NULL WHERE id = ?', [exerciseId, te.id]);
      db.run('UPDATE template_set SET percent_of_1rm = NULL WHERE template_exercise_id = ?', [te.id]);
    } else {
      db.run('UPDATE template_exercise SET exercise_id = ? WHERE id = ?', [exerciseId, te.id]);
    }
    snapshotMaxesForTemplate(te.template_id);
  });
}

/** Clears percentages and rest left on isolation exercises by templates made before the rule. */
export function normalizeIsolation(templateId: number): void {
  const db = getDb();
  db.tx(() => {
    const dirty = db.get<{ n: number }>(
      'SELECT (SELECT COUNT(*) FROM template_set ts JOIN template_exercise te ON te.id = ts.template_exercise_id ' +
        'JOIN exercise e ON e.id = te.exercise_id WHERE te.template_id = ?1 AND e.type = \'ISOLATION\' AND ts.percent_of_1rm IS NOT NULL) + ' +
        '(SELECT COUNT(*) FROM template_exercise te JOIN exercise e ON e.id = te.exercise_id ' +
        'WHERE te.template_id = ?1 AND e.type = \'ISOLATION\' AND te.rest_seconds IS NOT NULL) AS n',
      [templateId],
    )?.n ?? 0;
    if (dirty === 0) return;
    db.run(
      'UPDATE template_set SET percent_of_1rm = NULL WHERE percent_of_1rm IS NOT NULL AND template_exercise_id IN (' +
        'SELECT te.id FROM template_exercise te JOIN exercise e ON e.id = te.exercise_id ' +
        "WHERE te.template_id = ? AND e.type = 'ISOLATION')",
      [templateId],
    );
    db.run(
      'UPDATE template_exercise SET rest_seconds = NULL WHERE template_id = ? AND rest_seconds IS NOT NULL ' +
        "AND exercise_id IN (SELECT id FROM exercise WHERE type = 'ISOLATION')",
      [templateId],
    );
  });
}

/** Isolation exercises are planned as sets x reps: count rows (1-20), all with reps and no percentage. */
export function setIsolationSets(templateExerciseId: number, count: number, reps: number): void {
  const db = getDb();
  db.tx(() => {
    const te = db.get<TemplateExerciseDbRow>('SELECT * FROM template_exercise WHERE id = ?', [templateExerciseId]);
    if (!te) return;
    const n = Math.min(Math.max(Math.round(count), 1), MAX_ISOLATION_SETS);
    const r = Math.max(Math.round(reps), 1);
    const current = setsOf(db, templateExerciseId);
    for (const s of current.slice(n)) db.run('DELETE FROM template_set WHERE id = ?', [s.id]);
    current.slice(0, n).forEach((s, i) =>
      db.run('UPDATE template_set SET position = ?, reps = ?, percent_of_1rm = NULL, is_warmup = 0 WHERE id = ?', [i, r, s.id]),
    );
    for (let i = current.length; i < n; i++) {
      db.run(
        'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup) VALUES (?, ?, ?, NULL, 0)',
        [templateExerciseId, i, r],
      );
    }
    if (te.rest_seconds !== null) db.run('UPDATE template_exercise SET rest_seconds = NULL WHERE id = ?', [te.id]);
  });
}

export function removeExercise(templateExerciseId: number): void {
  const db = getDb();
  db.tx(() => {
    const te = db.get<TemplateExerciseDbRow>('SELECT * FROM template_exercise WHERE id = ?', [templateExerciseId]);
    if (!te) return;
    db.run('DELETE FROM template_exercise WHERE id = ?', [te.id]);
    renumber(db, 'template_exercise', exercisesOf(db, te.template_id).map((e) => e.id));
  });
}

export function reorderExercises(templateId: number, templateExerciseIdsInOrder: number[]): void {
  const db = getDb();
  db.tx(() => {
    const current = exercisesOf(db, templateId).map((e) => e.id);
    renumber(db, 'template_exercise', reordered(current, templateExerciseIdsInOrder));
  });
}

/** Copies the previous set's prescription. An isolation exercise never keeps a percentage. */
export function addSet(templateExerciseId: number, reps: number, percentOf1rm: number | null = null, isWarmup = false): number {
  const db = getDb();
  return db.tx(() => {
    const te = db.get<TemplateExerciseDbRow>('SELECT * FROM template_exercise WHERE id = ?', [templateExerciseId]);
    const isolation = te !== undefined && isIsolation(db, te.exercise_id);
    const existing = setsOf(db, templateExerciseId);
    const previous = existing.at(-1);
    const percent = isolation ? null : percentOf1rm;
    const setId = db.run(
      'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup, ' +
        'reps_max, amrap, rpe_target, optional, step_offset) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        templateExerciseId, existing.length, reps, percent, isWarmup,
        previous?.reps_max != null && previous.reps_max > reps ? previous.reps_max : null,
        previous?.amrap ?? 0, previous?.rpe_target ?? null, previous?.optional ?? 0,
        percent === null ? 0 : (previous?.step_offset ?? 0),
      ],
    ).lastInsertRowid;
    if (percent !== null && te) snapshotMaxesForTemplate(te.template_id);
    return setId;
  });
}

export interface SetPatch {
  reps?: number;
  /** Upper end of a rep range; null clears it. */
  repsMax?: number | null;
  percentOf1rm?: number | null;
  amrap?: boolean;
  rpeTarget?: number | null;
  optional?: boolean;
  stepOffset?: number;
}

/** A set without a percentage has no step offset, and an isolation exercise never keeps a percentage. */
export function updateSet(setId: number, patch: SetPatch): void {
  const db = getDb();
  db.tx(() => {
    const set = db.get<TemplateSetDbRow>('SELECT * FROM template_set WHERE id = ?', [setId]);
    if (!set) return;
    const te = db.get<TemplateExerciseDbRow>('SELECT * FROM template_exercise WHERE id = ?', [set.template_exercise_id]);
    const isolation = te !== undefined && isIsolation(db, te.exercise_id);
    const reps = patch.reps ?? set.reps;
    const repsMax = patch.repsMax !== undefined ? patch.repsMax : set.reps_max;
    const percent = isolation ? null : patch.percentOf1rm !== undefined ? patch.percentOf1rm : set.percent_of_1rm;
    const stepOffset = percent === null ? 0 : (patch.stepOffset ?? set.step_offset);
    db.run(
      'UPDATE template_set SET reps = ?, reps_max = ?, percent_of_1rm = ?, is_warmup = 0, amrap = ?, rpe_target = ?, ' +
        'optional = ?, step_offset = ? WHERE id = ?',
      [
        reps,
        repsMax !== null && repsMax <= reps ? null : repsMax,
        percent,
        patch.amrap ?? set.amrap !== 0,
        patch.rpeTarget !== undefined ? patch.rpeTarget : set.rpe_target,
        patch.optional ?? set.optional !== 0,
        stepOffset,
        setId,
      ],
    );
    if (percent !== null && te) snapshotMaxesForTemplate(te.template_id);
  });
}

export function setExerciseNotes(templateExerciseId: number, notes: string): void {
  getDb().run('UPDATE template_exercise SET notes = ? WHERE id = ?', [notes.trim(), templateExerciseId]);
}

export function removeSet(setId: number): void {
  const db = getDb();
  db.tx(() => {
    const set = db.get<TemplateSetDbRow>('SELECT * FROM template_set WHERE id = ?', [setId]);
    if (!set) return;
    db.run('DELETE FROM template_set WHERE id = ?', [setId]);
    renumber(db, 'template_set', setsOf(db, set.template_exercise_id).map((s) => s.id));
  });
}

export function reorderSets(templateExerciseId: number, setIdsInOrder: number[]): void {
  const db = getDb();
  db.tx(() => {
    const current = setsOf(db, templateExerciseId).map((s) => s.id);
    renumber(db, 'template_set', reordered(current, setIdsInOrder));
  });
}
