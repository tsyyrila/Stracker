import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import { exportBackup, importBackup } from '../../src/repo/backup';
import { listExercises, renameExercise, setExerciseArchived } from '../../src/repo/library';
import { createTemplate, getTemplateDetail, listTemplateSummaries } from '../../src/repo/templates';
import { addWorkoutFromLibrary, listLibraryWorkouts } from '../../src/repo/workoutLibrary';

beforeEach(async () => {
  await openMemoryDb();
});

describe('workoutLibrary', () => {
  it('lists the six bundled workouts with their counts', () => {
    const list = listLibraryWorkouts();
    expect(list.map((w) => w.name).sort()).toEqual(['Full body A', 'Full body B', 'Lower body', 'Pull', 'Push', 'Upper body']);
    const push = list.find((w) => w.key === 'push')!;
    expect(push).toMatchObject({ exerciseCount: 6, setCount: 18 });
  });

  it('adds a shared template with exercises and rep ranges', () => {
    const id = addWorkoutFromLibrary('upper-body');
    const detail = getTemplateDetail(id)!;
    expect(detail.template).toMatchObject({ name: 'Upper body', archived: false, programId: null });
    expect(detail.exercises).toHaveLength(6);
    expect(detail.exercises[0].exercise.name).toBe('Bench press');
    expect(detail.exercises[0].sets.map((s) => [s.reps, s.repsMax, s.percentOf1rm])).toEqual([[5, 8, null], [5, 8, null], [5, 8, null]]);
    expect(listTemplateSummaries().map((t) => t.name)).toContain('Upper body');
  });

  it('numbers the name when it is taken', () => {
    createTemplate('Push');
    const a = addWorkoutFromLibrary('push');
    const b = addWorkoutFromLibrary('push');
    const names = [a, b].map((id) => getTemplateDetail(id)!.template.name);
    expect(names).toEqual(['Push (2)', 'Push (3)']);
  });

  it('matches exercises case-insensitively and restores archived ones', () => {
    const squat = listExercises(true).find((e) => e.name === 'Squat')!;
    renameExercise(squat.id, 'SQUAT');
    setExerciseArchived(squat.id, true);
    const before = listExercises(true).length;
    const id = addWorkoutFromLibrary('lower-body');
    expect(getTemplateDetail(id)!.exercises[0].exercise.id).toBe(squat.id);
    expect(listExercises(true).find((e) => e.id === squat.id)!.archived).toBe(false);
    expect(listExercises(true)).toHaveLength(before);

  });

  it('stays available after a backup import', () => {
    const empty = exportBackup();
    addWorkoutFromLibrary('pull');
    importBackup(empty);
    expect(listTemplateSummaries()).toEqual([]);
    expect(listLibraryWorkouts()).toHaveLength(6);
    expect(getTemplateDetail(addWorkoutFromLibrary('pull'))!.template.name).toBe('Pull');
  });
});
