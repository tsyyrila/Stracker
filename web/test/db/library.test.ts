import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import {
  createExercise, createMuscle, getExercise, getExerciseWithMuscles, getMappings, listExercises, listMuscles,
  removeExercise, removeMuscle, renameExercise, setExerciseArchived, setExerciseMuscles, setOneRm,
} from '../../src/repo/library';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const muscleId = (name: string) => listMuscles().find((m) => m.name === name)!.id;

describe('library', () => {
  it('lists seeded exercises and hides archived ones unless asked', () => {
    expect(listExercises()).toHaveLength(37);
    const bench = listExercises().find((e) => e.name === 'Bench press')!;
    setExerciseArchived(bench.id, true);
    expect(listExercises()).toHaveLength(36);
    expect(listExercises(true)).toHaveLength(37);
    expect(getExercise(bench.id)!.archived).toBe(true);
  });

  it('creates an exercise with a guessed type and de-duplicated muscle roles', () => {
    const chest = muscleId('Chest');
    const triceps = muscleId('Triceps');
    const id = createExercise('  Cable crossover fly ', 'note', [chest], [chest, triceps]);
    const loaded = getExerciseWithMuscles(id)!;
    expect(loaded.exercise).toMatchObject({ name: 'Cable crossover fly', notes: 'note', oneRmKg: null, archived: false });
    expect(loaded.exercise.type).toBe('ISOLATION');
    expect(loaded.muscles.map((m) => [m.name, m.role])).toEqual([['Chest', 'PRIMARY'], ['Triceps', 'SECONDARY']]);
  });

  it('reports duplicate names readably', () => {
    expect(() => createExercise('Bench press')).toThrow('An exercise named "Bench press" already exists');
    expect(() => createMuscle('Chest')).toThrow(/already exists/);
    const id = createExercise('Zercher squat');
    expect(() => renameExercise(id, 'Bench press')).toThrow(/already exists/);
    expect(() => createExercise('   ')).toThrow(/empty/);
  });

  it('sets the 1RM and replaces mappings', () => {
    const id = createExercise('Zercher squat', '', [muscleId('Quads')]);
    setOneRm(id, 140);
    expect(getExercise(id)!.oneRmKg).toBe(140);
    setOneRm(id, null);
    expect(getExercise(id)!.oneRmKg).toBeNull();
    setExerciseMuscles(id, [muscleId('Glutes')], [muscleId('Quads')]);
    expect(getMappings(id).map((m) => m.role).sort()).toEqual(['PRIMARY', 'SECONDARY']);
  });

  it('deletes an unreferenced exercise together with its mappings', () => {
    const id = createExercise('Zercher squat', '', [muscleId('Quads')]);
    expect(removeExercise(id)).toBe('deleted');
    expect(getExercise(id)).toBeNull();
    expect(getMappings(id)).toEqual([]);
  });

  it('archives instead of deleting when a template or a session uses the exercise', () => {
    const a = createExercise('Zercher squat');
    const b = createExercise('Sissy squat');
    const t = db.run("INSERT INTO workout_template (name, archived) VALUES ('T', 0)").lastInsertRowid;
    db.run('INSERT INTO template_exercise (template_id, exercise_id, position) VALUES (?, ?, 0)', [t, a]);
    const s = db.run("INSERT INTO workout_session (started_at, local_date, notes) VALUES (1, '2026-01-01', '')").lastInsertRowid;
    db.run('INSERT INTO session_exercise (session_id, exercise_id, position) VALUES (?, ?, 0)', [s, b]);
    expect(removeExercise(a)).toBe('archived');
    expect(removeExercise(b)).toBe('archived');
    expect(getExercise(a)!.archived).toBe(true);
    expect(getExercise(b)!.archived).toBe(true);
  });

  it('archives a muscle that exercises use and deletes a free one', () => {
    expect(removeMuscle(muscleId('Chest'))).toBe('archived');
    expect(listMuscles()).toHaveLength(14);
    expect(listMuscles(true)).toHaveLength(15);
    const id = createMuscle('Neck');
    expect(removeMuscle(id)).toBe('deleted');
    expect(listMuscles(true)).toHaveLength(15);
  });
});
