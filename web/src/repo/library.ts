import { getDb } from '../db/connection';
import type { Db } from '../db/sqlite';
import type { Exercise, ExerciseMuscle, ExerciseType, MuscleGroup, MuscleRole } from '../db/types';
import { guessExerciseType } from '../domain/exerciseType';

export type RemoveResult = 'deleted' | 'archived';

/** An exercise-muscle link with the muscle's name, for list screens. */
export interface ExerciseMuscleRow {
  exerciseId: number;
  muscleGroupId: number;
  muscleName: string;
  role: MuscleRole;
}

export interface ExerciseWithMuscles {
  exercise: Exercise;
  muscles: { muscleGroupId: number; name: string; role: MuscleRole }[];
}

interface MuscleDbRow { id: number; name: string; archived: number }
interface ExerciseDbRow {
  id: number;
  name: string;
  notes: string;
  one_rm_kg: number | null;
  archived: number;
  type: ExerciseType;
}

const toMuscle = (r: MuscleDbRow): MuscleGroup => ({ id: r.id, name: r.name, archived: r.archived !== 0 });
const toExercise = (r: ExerciseDbRow): Exercise => ({
  id: r.id,
  name: r.name,
  notes: r.notes,
  oneRmKg: r.one_rm_kg,
  archived: r.archived !== 0,
  type: r.type,
});

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('The name must not be empty');
  return trimmed;
}

// The unique name indexes are case-sensitive, like Room's.
function withUniqueName<T>(subject: string, name: string, write: () => T): T {
  try {
    return write();
  } catch (e) {
    if (e instanceof Error && /UNIQUE constraint failed/.test(e.message)) {
      throw new Error(`${subject} named "${name}" already exists`);
    }
    throw e;
  }
}

export function listMuscles(includeArchived = false): MuscleGroup[] {
  return getDb()
    .all<MuscleDbRow>('SELECT * FROM muscle_group WHERE archived = 0 OR ? ORDER BY name COLLATE NOCASE', [includeArchived])
    .map(toMuscle);
}

export function getMuscle(id: number): MuscleGroup | null {
  const row = getDb().get<MuscleDbRow>('SELECT * FROM muscle_group WHERE id = ?', [id]);
  return row ? toMuscle(row) : null;
}

export function listExercises(includeArchived = false): Exercise[] {
  return getDb()
    .all<ExerciseDbRow>('SELECT * FROM exercise WHERE archived = 0 OR ? ORDER BY name COLLATE NOCASE', [includeArchived])
    .map(toExercise);
}

export function getExercise(id: number): Exercise | null {
  const row = getDb().get<ExerciseDbRow>('SELECT * FROM exercise WHERE id = ?', [id]);
  return row ? toExercise(row) : null;
}

export function getExerciseWithMuscles(id: number): ExerciseWithMuscles | null {
  const exercise = getExercise(id);
  if (!exercise) return null;
  const muscles = getDb()
    .all<{ muscle_group_id: number; name: string; role: MuscleRole }>(
      'SELECT em.muscle_group_id, m.name, em.role FROM exercise_muscle em JOIN muscle_group m ON m.id = em.muscle_group_id ' +
        'WHERE em.exercise_id = ? ORDER BY em.role, m.name COLLATE NOCASE',
      [id],
    )
    .map((r) => ({ muscleGroupId: r.muscle_group_id, name: r.name, role: r.role }));
  return { exercise, muscles };
}

export function listAllMappings(): ExerciseMuscleRow[] {
  return getDb()
    .all<{ exercise_id: number; muscle_group_id: number; muscle_name: string; role: MuscleRole }>(
      'SELECT em.exercise_id, em.muscle_group_id, m.name AS muscle_name, em.role FROM exercise_muscle em ' +
        'JOIN muscle_group m ON m.id = em.muscle_group_id ORDER BY em.role, m.name COLLATE NOCASE',
    )
    .map((r) => ({ exerciseId: r.exercise_id, muscleGroupId: r.muscle_group_id, muscleName: r.muscle_name, role: r.role }));
}

export function getMappings(exerciseId: number): ExerciseMuscle[] {
  return getDb()
    .all<{ exercise_id: number; muscle_group_id: number; role: MuscleRole }>(
      'SELECT * FROM exercise_muscle WHERE exercise_id = ?',
      [exerciseId],
    )
    .map((r) => ({ exerciseId: r.exercise_id, muscleGroupId: r.muscle_group_id, role: r.role }));
}

export function createMuscle(name: string): number {
  const clean = cleanName(name);
  return withUniqueName('A muscle group', clean, () =>
    getDb().run('INSERT INTO muscle_group (name, archived) VALUES (?, 0)', [clean]).lastInsertRowid,
  );
}

export function renameMuscle(id: number, name: string): void {
  const clean = cleanName(name);
  withUniqueName('A muscle group', clean, () => getDb().run('UPDATE muscle_group SET name = ? WHERE id = ?', [clean, id]));
}

export function setMuscleArchived(id: number, archived: boolean): void {
  getDb().run('UPDATE muscle_group SET archived = ? WHERE id = ?', [archived, id]);
}

export function removeMuscle(id: number): RemoveResult {
  const db = getDb();
  return db.tx(() => {
    if (!getMuscle(id)) return 'deleted';
    const refs = db.get<{ n: number }>('SELECT COUNT(*) AS n FROM exercise_muscle WHERE muscle_group_id = ?', [id])!.n;
    if (refs > 0) {
      db.run('UPDATE muscle_group SET archived = 1 WHERE id = ?', [id]);
      return 'archived';
    }
    db.run('DELETE FROM muscle_group WHERE id = ?', [id]);
    return 'deleted';
  });
}

/** A muscle listed as both primary and secondary is kept as primary. */
function replaceMappings(db: Db, exerciseId: number, primary: number[], secondary: number[]): void {
  const p = [...new Set(primary)];
  const s = [...new Set(secondary)].filter((m) => !p.includes(m));
  db.run('DELETE FROM exercise_muscle WHERE exercise_id = ?', [exerciseId]);
  for (const [ids, role] of [[p, 'PRIMARY'], [s, 'SECONDARY']] as const) {
    for (const muscleId of ids) {
      db.run('INSERT INTO exercise_muscle (exercise_id, muscle_group_id, role) VALUES (?, ?, ?)', [
        exerciseId,
        muscleId,
        role,
      ]);
    }
  }
}

export function createExercise(
  name: string,
  notes = '',
  primaryMuscleIds: number[] = [],
  secondaryMuscleIds: number[] = [],
): number {
  const db = getDb();
  const clean = cleanName(name);
  return withUniqueName('An exercise', clean, () =>
    db.tx(() => {
      const id = db.run(
        'INSERT INTO exercise (name, notes, one_rm_kg, archived, type) VALUES (?, ?, NULL, 0, ?)',
        [clean, notes, guessExerciseType(clean)],
      ).lastInsertRowid;
      replaceMappings(db, id, primaryMuscleIds, secondaryMuscleIds);
      return id;
    }),
  );
}

export function updateExercise(exercise: Exercise): void {
  const clean = cleanName(exercise.name);
  withUniqueName('An exercise', clean, () =>
    getDb().run(
      'UPDATE exercise SET name = ?, notes = ?, one_rm_kg = ?, archived = ?, type = ? WHERE id = ?',
      [clean, exercise.notes, exercise.oneRmKg, exercise.archived, exercise.type, exercise.id],
    ),
  );
}

export function renameExercise(id: number, name: string): void {
  const clean = cleanName(name);
  withUniqueName('An exercise', clean, () => getDb().run('UPDATE exercise SET name = ? WHERE id = ?', [clean, id]));
}

export function setExerciseNotes(id: number, notes: string): void {
  getDb().run('UPDATE exercise SET notes = ? WHERE id = ?', [notes, id]);
}

export function setOneRm(id: number, oneRmKg: number | null): void {
  getDb().run('UPDATE exercise SET one_rm_kg = ? WHERE id = ?', [oneRmKg, id]);
}

export function setExerciseType(id: number, type: ExerciseType): void {
  getDb().run('UPDATE exercise SET type = ? WHERE id = ?', [type, id]);
}

export function setExerciseArchived(id: number, archived: boolean): void {
  getDb().run('UPDATE exercise SET archived = ? WHERE id = ?', [archived, id]);
}

export function setExerciseMuscles(exerciseId: number, primaryMuscleIds: number[], secondaryMuscleIds: number[]): void {
  const db = getDb();
  db.tx(() => replaceMappings(db, exerciseId, primaryMuscleIds, secondaryMuscleIds));
}

export function removeExercise(id: number): RemoveResult {
  const db = getDb();
  return db.tx(() => {
    if (!getExercise(id)) return 'deleted';
    const refs = db.get<{ n: number }>(
      'SELECT (SELECT COUNT(*) FROM session_exercise WHERE exercise_id = ?1) + ' +
        '(SELECT COUNT(*) FROM template_exercise WHERE exercise_id = ?1) AS n',
      [id],
    )!.n;
    if (refs > 0) {
      db.run('UPDATE exercise SET archived = 1 WHERE id = ?', [id]);
      return 'archived';
    }
    db.run('DELETE FROM exercise WHERE id = ?', [id]);
    return 'deleted';
  });
}

export interface LibrarySnapshot {
  exercises: Exercise[];
  muscles: MuscleGroup[];
  mappings: ExerciseMuscleRow[];
}

/** Everything the Library screens list, archived rows included, in one call. */
export function getLibrarySnapshot(): LibrarySnapshot {
  return { exercises: listExercises(true), muscles: listMuscles(true), mappings: listAllMappings() };
}

/** Sets one muscle's role on an exercise; null removes the link. */
export function setExerciseMuscleRole(exerciseId: number, muscleGroupId: number, role: MuscleRole | null): void {
  const db = getDb();
  if (role === null) {
    db.run('DELETE FROM exercise_muscle WHERE exercise_id = ? AND muscle_group_id = ?', [exerciseId, muscleGroupId]);
  } else {
    db.run('INSERT OR REPLACE INTO exercise_muscle (exercise_id, muscle_group_id, role) VALUES (?, ?, ?)', [
      exerciseId,
      muscleGroupId,
      role,
    ]);
  }
}
