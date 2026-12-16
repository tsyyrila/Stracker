import { backupToRows, parseBackup, rowsToBackup, type BackupRows } from '../backup/format';
import { getDb } from '../db/connection';
import type { Db } from '../db/sqlite';
import type { ExerciseType, MuscleRole, ProgramKind } from '../db/types';
import { getSettings, replaceSettings, updateSettings } from './settings';

export interface BackupSummary {
  exportedAt: string;
  sessions: number;
  exercises: number;
}

type Row = Record<string, unknown>;

const flag = (v: unknown) => v !== 0;

function selectAll<T = Row>(db: Db, table: string, order = 'id'): T[] {
  return db.all<T>(`SELECT * FROM ${table} ORDER BY ${order}`);
}

function readCatalog(db: Db): Pick<BackupRows, 'muscleGroups' | 'exercises' | 'exerciseMuscles'> {
  return {
    muscleGroups: selectAll<{ id: number; name: string; archived: number }>(db, 'muscle_group').map((r) => ({
      id: r.id, name: r.name, archived: flag(r.archived),
    })),
    exercises: selectAll<{
      id: number; name: string; notes: string; one_rm_kg: number | null; archived: number; type: ExerciseType;
    }>(db, 'exercise').map((r) => ({
      id: r.id, name: r.name, notes: r.notes, oneRmKg: r.one_rm_kg, archived: flag(r.archived), type: r.type,
    })),
    exerciseMuscles: selectAll<{ exercise_id: number; muscle_group_id: number; role: MuscleRole }>(
      db, 'exercise_muscle', 'exercise_id, muscle_group_id',
    ).map((r) => ({ exerciseId: r.exercise_id, muscleGroupId: r.muscle_group_id, role: r.role })),
  };
}

function readPlans(
  db: Db,
): Pick<BackupRows, 'templates' | 'templateExercises' | 'templateSets' | 'programs' | 'programSlots' | 'programMaxes' | 'programWeeks'> {
  return {
    templates: selectAll<{ id: number; name: string; archived: number; program_id: number | null }>(
      db, 'workout_template',
    ).map((r) => ({ id: r.id, name: r.name, archived: flag(r.archived), programId: r.program_id })),
    templateExercises: selectAll<{
      id: number; template_id: number; exercise_id: number; position: number; rest_seconds: number | null; notes: string;
    }>(db, 'template_exercise').map((r) => ({
      id: r.id, templateId: r.template_id, exerciseId: r.exercise_id, position: r.position, restSeconds: r.rest_seconds,
      notes: r.notes,
    })),
    templateSets: selectAll<{
      id: number; template_exercise_id: number; position: number; reps: number; percent_of_1rm: number | null;
      is_warmup: number; reps_max: number | null; amrap: number; rpe_target: number | null; optional: number;
      step_offset: number;
    }>(db, 'template_set').map((r) => ({
      id: r.id, templateExerciseId: r.template_exercise_id, position: r.position, reps: r.reps,
      percentOf1rm: r.percent_of_1rm, isWarmup: flag(r.is_warmup), repsMax: r.reps_max, amrap: flag(r.amrap),
      rpeTarget: r.rpe_target, optional: flag(r.optional), stepOffset: r.step_offset,
    })),
    programs: selectAll<{
      id: number; name: string; active: number; next_position: number; archived: number; kind: ProgramKind;
      training_max_percent: number; notes: string;
    }>(db, 'program').map((r) => ({
      id: r.id, name: r.name, active: flag(r.active), nextPosition: r.next_position, archived: flag(r.archived),
      kind: r.kind, trainingMaxPercent: r.training_max_percent, notes: r.notes,
    })),
    programSlots: selectAll<{
      id: number; program_id: number; position: number; template_id: number; week: number | null; label: string | null;
    }>(db, 'program_slot').map((r) => ({
      id: r.id, programId: r.program_id, position: r.position, templateId: r.template_id, week: r.week, label: r.label,
    })),
    programMaxes: selectAll<{ program_id: number; exercise_id: number; max_kg: number | null }>(
      db, 'program_max', 'program_id, exercise_id',
    ).map((r) => ({ programId: r.program_id, exerciseId: r.exercise_id, maxKg: r.max_kg })),
    programWeeks: selectAll<{ program_id: number; week: number; name: string }>(
      db, 'program_week', 'program_id, week',
    ).map((r) => ({ programId: r.program_id, week: r.week, name: r.name })),
  };
}

function readHistory(
  db: Db,
): Pick<BackupRows, 'sessions' | 'sessionExercises' | 'sets' | 'bodyweightEntries' | 'sickDays'> {
  return {
    sessions: selectAll<{
      id: number; template_id: number | null; program_id: number | null; started_at: number; finished_at: number | null;
      local_date: string; notes: string; title: string | null; program_name: string | null;
    }>(db, 'workout_session').map((r) => ({
      id: r.id, templateId: r.template_id, programId: r.program_id, startedAt: r.started_at, finishedAt: r.finished_at,
      localDate: r.local_date, notes: r.notes, title: r.title, programName: r.program_name,
    })),
    sessionExercises: selectAll<{
      id: number; session_id: number; exercise_id: number; position: number; rest_seconds: number | null; notes: string;
    }>(db, 'session_exercise').map((r) => ({
      id: r.id, sessionId: r.session_id, exerciseId: r.exercise_id, position: r.position, restSeconds: r.rest_seconds,
      notes: r.notes,
    })),
    sets: selectAll<{
      id: number; session_exercise_id: number; position: number; weight_kg: number | null; reps: number;
      rpe: number | null; is_warmup: number; is_completed: number; reps_max: number | null; amrap: number;
      rpe_target: number | null; optional: number; reps_min: number | null;
    }>(db, 'set_entry').map((r) => ({
      id: r.id, sessionExerciseId: r.session_exercise_id, position: r.position, weightKg: r.weight_kg, reps: r.reps,
      rpe: r.rpe, isWarmup: flag(r.is_warmup), isCompleted: flag(r.is_completed), repsMax: r.reps_max,
      amrap: flag(r.amrap), rpeTarget: r.rpe_target, optional: flag(r.optional),
      repsMin: r.reps_min,
    })),
    bodyweightEntries: selectAll<{
      id: number; local_date: string; measured_at: number; weight_kg: number; note: string | null;
    }>(db, 'bodyweight_entry').map((r) => ({
      id: r.id, localDate: r.local_date, measuredAt: r.measured_at, weightKg: r.weight_kg, note: r.note,
    })),
    sickDays: selectAll<{ local_date: string }>(db, 'sick_day', 'local_date').map((r) => r.local_date),
  };
}

function readRows(db: Db): BackupRows {
  return { ...readCatalog(db), ...readPlans(db), ...readHistory(db) };
}

// Children before parents so restrict foreign keys never fire.
const DELETE_ORDER = [
  'set_entry', 'session_exercise', 'workout_session', 'program_max', 'program_week', 'program_slot', 'template_set', 'template_exercise',
  'workout_template', 'program', 'exercise_muscle', 'exercise', 'muscle_group', 'bodyweight_entry', 'sick_day',
];

function insertAll<T>(db: Db, sql: string, rows: T[], params: (r: T) => unknown[]): void {
  for (const r of rows) db.run(sql, params(r));
}

function writeRows(db: Db, rows: BackupRows): void {
  for (const table of DELETE_ORDER) db.run(`DELETE FROM ${table}`);
  insertAll(db, 'INSERT INTO muscle_group (id, name, archived) VALUES (?, ?, ?)', rows.muscleGroups,
    (r) => [r.id, r.name, r.archived]);
  insertAll(db, 'INSERT INTO exercise (id, name, notes, one_rm_kg, archived, type) VALUES (?, ?, ?, ?, ?, ?)', rows.exercises,
    (r) => [r.id, r.name, r.notes, r.oneRmKg, r.archived, r.type]);
  insertAll(db, 'INSERT INTO exercise_muscle (exercise_id, muscle_group_id, role) VALUES (?, ?, ?)', rows.exerciseMuscles,
    (r) => [r.exerciseId, r.muscleGroupId, r.role]);
  insertAll(db,
    'INSERT INTO program (id, name, active, next_position, archived, kind, training_max_percent, notes) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    rows.programs,
    (r) => [r.id, r.name, r.active, r.nextPosition, r.archived, r.kind, r.trainingMaxPercent, r.notes]);
  insertAll(db, 'INSERT INTO workout_template (id, name, archived, program_id) VALUES (?, ?, ?, ?)', rows.templates,
    (r) => [r.id, r.name, r.archived, r.programId]);
  insertAll(db,
    'INSERT INTO template_exercise (id, template_id, exercise_id, position, rest_seconds, notes) VALUES (?, ?, ?, ?, ?, ?)',
    rows.templateExercises, (r) => [r.id, r.templateId, r.exerciseId, r.position, r.restSeconds, r.notes]);
  insertAll(db,
    'INSERT INTO template_set (id, template_exercise_id, position, reps, percent_of_1rm, is_warmup, reps_max, amrap, ' +
      'rpe_target, optional, step_offset) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    rows.templateSets,
    (r) => [r.id, r.templateExerciseId, r.position, r.reps, r.percentOf1rm, r.isWarmup, r.repsMax, r.amrap, r.rpeTarget,
      r.optional, r.stepOffset]);
  insertAll(db, 'INSERT INTO program_slot (id, program_id, position, template_id, week, label) VALUES (?, ?, ?, ?, ?, ?)',
    rows.programSlots, (r) => [r.id, r.programId, r.position, r.templateId, r.week, r.label]);
  insertAll(db, 'INSERT INTO program_max (program_id, exercise_id, max_kg) VALUES (?, ?, ?)', rows.programMaxes,
    (r) => [r.programId, r.exerciseId, r.maxKg]);
  insertAll(db, 'INSERT INTO program_week (program_id, week, name) VALUES (?, ?, ?)', rows.programWeeks,
    (r) => [r.programId, r.week, r.name]);
  insertAll(db,
    'INSERT INTO workout_session (id, template_id, program_id, started_at, finished_at, local_date, notes, title, program_name) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    rows.sessions,
    (r) => [r.id, r.templateId, r.programId, r.startedAt, r.finishedAt, r.localDate, r.notes, r.title, r.programName]);
  insertAll(db,
    'INSERT INTO session_exercise (id, session_id, exercise_id, position, rest_seconds, notes) VALUES (?, ?, ?, ?, ?, ?)',
    rows.sessionExercises, (r) => [r.id, r.sessionId, r.exerciseId, r.position, r.restSeconds, r.notes]);
  insertAll(db,
    'INSERT INTO set_entry (id, session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed, reps_max, ' +
      'amrap, rpe_target, optional, reps_min) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    rows.sets,
    (r) => [r.id, r.sessionExerciseId, r.position, r.weightKg, r.reps, r.rpe, r.isWarmup, r.isCompleted, r.repsMax,
      r.amrap, r.rpeTarget, r.optional, r.repsMin]);
  insertAll(db, 'INSERT INTO bodyweight_entry (id, local_date, measured_at, weight_kg, note) VALUES (?, ?, ?, ?, ?)',
    rows.bodyweightEntries, (r) => [r.id, r.localDate, r.measuredAt, r.weightKg, r.note]);
  insertAll(db, 'INSERT INTO sick_day (local_date) VALUES (?)', rows.sickDays, (d) => [d]);
}

/** The backup file as JSON text, built in one transaction; records the export time in the settings. */
export function exportBackup(): string {
  const db = getDb();
  const text = db.tx(() => {
    const file = rowsToBackup(readRows(db), getSettings());
    return JSON.stringify(file, null, 2);
  });
  updateSettings({ lastBackupAt: Date.now() });
  return text;
}

/** Validates the whole file without writing anything; for the confirmation before an import. */
export function inspectBackup(text: string): BackupSummary {
  const file = parseBackup(text);
  return { exportedAt: file.exportedAt, sessions: file.sessions.length, exercises: file.exercises.length };
}

/** Replaces all data and settings with the file's, validated in full first; keeps `lastBackupAt`. */
export function importBackup(text: string): BackupSummary {
  const file = parseBackup(text);
  const { settings, rows } = backupToRows(file);
  const db = getDb();
  db.tx(() => {
    writeRows(db, rows);
    // A file from before the training max was fixed may carry another percentage.
    db.run('UPDATE program SET training_max_percent = 100');
    // The app is kg and Monday only; an old backup must not bring lb or another week start back.
    replaceSettings({ ...settings, unit: 'KG', weekStart: 'MONDAY', lastBackupAt: null });
  });
  return { exportedAt: file.exportedAt, sessions: file.sessions.length, exercises: file.exercises.length };
}
