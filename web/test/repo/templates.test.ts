import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import { listExercises } from '../../src/repo/library';
import {
  addExercise, addSet, createTemplate, duplicateTemplate, getTemplateDetail, setExerciseNotes, updateSet,
} from '../../src/repo/templates';

beforeEach(async () => {
  await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;

function squatSet() {
  const templateId = createTemplate('Day');
  const teId = addExercise(templateId, exerciseId('Squat'));
  const setId = getTemplateDetail(templateId)!.exercises[0].sets[0].id;
  return { templateId, teId, setId };
}

describe('updateSet prescription', () => {
  it('stores the range, max reps, RPE, optional and step offset', () => {
    const { templateId, setId } = squatSet();
    updateSet(setId, { reps: 4, repsMax: 6, percentOf1rm: 80, amrap: true, rpeTarget: 8.5, optional: true, stepOffset: 1 });
    expect(getTemplateDetail(templateId)!.exercises[0].sets[0]).toMatchObject({
      reps: 4, repsMax: 6, percentOf1rm: 80, amrap: true, rpeTarget: 8.5, optional: true, stepOffset: 1,
    });
  });

  it('leaves unmentioned fields alone and clears with null', () => {
    const { templateId, setId } = squatSet();
    updateSet(setId, { repsMax: 8, rpeTarget: 7, percentOf1rm: 70 });
    updateSet(setId, { reps: 6 });
    updateSet(setId, { rpeTarget: null });
    expect(getTemplateDetail(templateId)!.exercises[0].sets[0]).toMatchObject({
      reps: 6, repsMax: 8, rpeTarget: null, percentOf1rm: 70,
    });
  });

  it('drops a range whose upper end no longer exceeds the reps', () => {
    const { templateId, setId } = squatSet();
    updateSet(setId, { reps: 4, repsMax: 6 });
    updateSet(setId, { reps: 6 });
    expect(getTemplateDetail(templateId)!.exercises[0].sets[0].repsMax).toBeNull();
  });

  it('resets the step offset when the percentage is cleared', () => {
    const { templateId, setId } = squatSet();
    updateSet(setId, { percentOf1rm: 80, stepOffset: -1 });
    updateSet(setId, { percentOf1rm: null });
    expect(getTemplateDetail(templateId)!.exercises[0].sets[0].stepOffset).toBe(0);
  });
});

describe('addSet', () => {
  it("copies the previous set's prescription", () => {
    const { templateId, teId, setId } = squatSet();
    updateSet(setId, { reps: 4, repsMax: 6, percentOf1rm: 80, amrap: true, rpeTarget: 9, optional: true, stepOffset: 1 });
    addSet(teId, 4, 80);
    expect(getTemplateDetail(templateId)!.exercises[0].sets[1]).toMatchObject({
      reps: 4, repsMax: 6, percentOf1rm: 80, amrap: true, rpeTarget: 9, optional: true, stepOffset: 1,
    });
  });

  it('keeps no range at or below the new reps and no offset without a percentage', () => {
    const { templateId, teId, setId } = squatSet();
    updateSet(setId, { repsMax: 8, percentOf1rm: 80, stepOffset: 1 });
    addSet(teId, 8, null);
    expect(getTemplateDetail(templateId)!.exercises[0].sets[1]).toMatchObject({ repsMax: null, stepOffset: 0 });
  });
});

describe('duplicateTemplate', () => {
  it('copies exercise notes and every set prescription column', () => {
    const { templateId, teId, setId } = squatSet();
    setExerciseNotes(teId, '  Back-off: 3 x 5  ');
    updateSet(setId, { reps: 4, repsMax: 6, percentOf1rm: 80, amrap: true, rpeTarget: 9, optional: true, stepOffset: 2 });
    addSet(teId, 3, 60);

    const copy = getTemplateDetail(duplicateTemplate(templateId))!.exercises[0];
    expect(copy.templateExercise.notes).toBe('Back-off: 3 x 5');
    expect(copy.sets).toHaveLength(2);
    expect(copy.sets[0]).toMatchObject({
      reps: 4, repsMax: 6, percentOf1rm: 80, amrap: true, rpeTarget: 9, optional: true, stepOffset: 2,
    });
    expect(copy.sets[1]).toMatchObject({ reps: 3, percentOf1rm: 60, repsMax: 6, amrap: true, stepOffset: 2 });
  });

  it('keeps notes on an isolation exercise but no percentage or offset', () => {
    const templateId = createTemplate('Arms');
    const teId = addExercise(templateId, exerciseId('Barbell curl'));
    setExerciseNotes(teId, 'Slow');
    const setId = getTemplateDetail(templateId)!.exercises[0].sets[0].id;
    updateSet(setId, { repsMax: 12, optional: true });
    const copy = getTemplateDetail(duplicateTemplate(templateId))!.exercises[0];
    expect(copy.templateExercise.notes).toBe('Slow');
    expect(copy.sets[0]).toMatchObject({ repsMax: 12, optional: true, percentOf1rm: null, stepOffset: 0 });
  });
});
