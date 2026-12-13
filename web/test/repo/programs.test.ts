import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { listExercises } from '../../src/repo/library';
import {
  addSlot, advance, createProgram, deleteProgram, getProgram, getProgramDetail, listPrograms, nextTemplateId,
  removeSlot, removeTemplateFromPrograms, reorderSlots, setActive, setNextPosition, skip,
} from '../../src/repo/programs';
import {
  addExercise, addSet, createTemplate, duplicateTemplate, getTemplateDetail, listTemplateSummaries, normalizeIsolation,
  removeExercise, removeSet, removeTemplate, renameTemplate, reorderExercises, reorderSets, replaceExercise,
  setIsolationSets, updateSet,
} from '../../src/repo/templates';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;

function rotation(...names: string[]) {
  const programId = createProgram('Rotation');
  const templateIds = names.map((n) => createTemplate(n));
  const slotIds = templateIds.map((t) => addSlot(programId, t));
  return { programId, templateIds, slotIds };
}

const slotTemplates = (programId: number) => getProgramDetail(programId)!.slots.map((s) => s.templateId);
const marker = (programId: number) => getProgram(programId)!.nextPosition;
const markedTemplate = (programId: number) => slotTemplates(programId)[marker(programId)];

describe('programs', () => {
  it('makes the first program active and keeps a single active one', () => {
    const a = createProgram('A');
    const b = createProgram('B');
    expect(listPrograms().map((p) => [p.name, p.active])).toEqual([['A', true], ['B', false]]);
    setActive(b);
    expect(listPrograms().map((p) => [p.name, p.active])).toEqual([['A', false], ['B', true]]);
    deleteProgram(b);
    expect(listPrograms().map((p) => p.id)).toEqual([a]);
  });

  it('advances the marker with wrap-around and skip does the same', () => {
    const { programId, templateIds } = rotation('Upper', 'Lower', 'Pull');
    expect(nextTemplateId()).toBe(templateIds[0]);
    advance();
    expect(marker(programId)).toBe(1);
    skip();
    skip();
    expect(marker(programId)).toBe(0);
    expect(nextTemplateId()).toBe(templateIds[0]);
  });

  it('clamps an explicit marker and ignores an empty program', () => {
    const { programId } = rotation('Upper', 'Lower');
    setNextPosition(programId, 9);
    expect(marker(programId)).toBe(1);
    const empty = createProgram('Empty');
    setNextPosition(empty, 3);
    expect(marker(empty)).toBe(0);
    setActive(empty);
    advance();
    expect(marker(empty)).toBe(0);
    expect(nextTemplateId()).toBeNull();
  });

  it('keeps the marker on the same template when slots are reordered', () => {
    const { programId, slotIds, templateIds } = rotation('Upper', 'Lower', 'Pull', 'Legs');
    setNextPosition(programId, 2);
    reorderSlots(programId, [slotIds[3], slotIds[2], slotIds[0], slotIds[1]]);
    expect(slotTemplates(programId)).toEqual([templateIds[3], templateIds[2], templateIds[0], templateIds[1]]);
    expect(marker(programId)).toBe(1);
    expect(markedTemplate(programId)).toBe(templateIds[2]);
  });

  it('keeps the marker on the same template when an earlier slot is removed', () => {
    const { programId, slotIds, templateIds } = rotation('Upper', 'Lower', 'Pull');
    setNextPosition(programId, 2);
    removeSlot(slotIds[0]);
    expect(marker(programId)).toBe(1);
    expect(markedTemplate(programId)).toBe(templateIds[2]);
  });

  it('moves the marker to the slot now at that position when the marked slot is removed', () => {
    const { programId, slotIds, templateIds } = rotation('Upper', 'Lower', 'Pull');
    setNextPosition(programId, 1);
    removeSlot(slotIds[1]);
    expect(marker(programId)).toBe(1);
    expect(markedTemplate(programId)).toBe(templateIds[2]);

    removeSlot(slotIds[2]);
    expect(marker(programId)).toBe(0);
    expect(markedTemplate(programId)).toBe(templateIds[0]);

    removeSlot(slotIds[0]);
    expect(marker(programId)).toBe(0);
    expect(slotTemplates(programId)).toEqual([]);
  });

  it('follows another slot with the same template when the marked slot goes', () => {
    const programId = createProgram('Rotation');
    const upper = createTemplate('Upper');
    const lower = createTemplate('Lower');
    const slots = [upper, lower, upper].map((t) => addSlot(programId, t));
    setNextPosition(programId, 0);
    removeSlot(slots[0]);
    expect(markedTemplate(programId)).toBe(upper);
    expect(marker(programId)).toBe(1);
  });

  it('removes a deleted template from every program and keeps each marker', () => {
    const a = rotation('Upper', 'Lower', 'Pull');
    const other = createProgram('Other');
    addSlot(other, a.templateIds[1]);
    addSlot(other, a.templateIds[2]);
    setNextPosition(a.programId, 2);
    setNextPosition(other, 1);

    removeTemplateFromPrograms(a.templateIds[1]);
    expect(slotTemplates(a.programId)).toEqual([a.templateIds[0], a.templateIds[2]]);
    expect(markedTemplate(a.programId)).toBe(a.templateIds[2]);
    expect(slotTemplates(other)).toEqual([a.templateIds[2]]);
    expect(markedTemplate(other)).toBe(a.templateIds[2]);
  });

  it('plans weighted sets per muscle for one cycle', () => {
    const programId = createProgram('P');
    const t = createTemplate('Push');
    const bench = addExercise(t, exerciseId('Bench press'));
    addSet(bench, 5);
    addSet(bench, 5, 80, true);
    addSlot(programId, t);
    addSlot(programId, t);
    const planned = getProgramDetail(programId)!.planned;
    // two cycles of two non-warmup sets: bench is primary for chest, secondary for triceps
    expect(planned.find((p) => p.name === 'Chest')!.sets).toBe(4);
    expect(planned.find((p) => p.name === 'Triceps')!.sets).toBe(2);
  });
});

describe('templates', () => {
  it('adds an exercise with a starter set and keeps positions contiguous', () => {
    const t = createTemplate('Upper');
    const bench = addExercise(t, exerciseId('Bench press'));
    const row = addExercise(t, exerciseId('Barbell row'));
    const press = addExercise(t, exerciseId('Overhead press'));
    expect(getTemplateDetail(t)!.exercises.map((e) => e.sets.map((s) => s.reps))).toEqual([[5], [5], [5]]);

    reorderExercises(t, [press, bench]);
    expect(getTemplateDetail(t)!.exercises.map((e) => e.templateExercise.id)).toEqual([press, bench, row]);
    removeExercise(press);
    expect(getTemplateDetail(t)!.exercises.map((e) => [e.templateExercise.id, e.templateExercise.position])).toEqual([
      [bench, 0],
      [row, 1],
    ]);
  });

  it('edits and reorders sets, renumbering after a removal', () => {
    const t = createTemplate('Upper');
    const te = addExercise(t, exerciseId('Bench press'));
    const s1 = addSet(te, 5, 65);
    const s2 = addSet(te, 3, 85);
    updateSet(s1, { percentOf1rm: 70 });
    updateSet(s2, { reps: 2 });
    reorderSets(te, [s2, s1]);
    const sets = () => getTemplateDetail(t)!.exercises[0].sets;
    expect(sets().map((s) => [s.reps, s.percentOf1rm])).toEqual([[2, 85], [5, 70], [5, null]]);
    removeSet(s2);
    expect(sets().map((s) => s.position)).toEqual([0, 1]);
  });

  it('keeps isolation exercises free of percentages and rest', () => {
    const t = createTemplate('Arms');
    const curl = addExercise(t, exerciseId('Dumbbell curl'));
    const set = addSet(curl, 12, 70);
    expect(getTemplateDetail(t)!.exercises[0].sets.every((s) => s.percentOf1rm === null)).toBe(true);
    updateSet(set, { percentOf1rm: 60 });
    expect(getTemplateDetail(t)!.exercises[0].sets.every((s) => s.percentOf1rm === null)).toBe(true);

    setIsolationSets(curl, 4, 10);
    expect(getTemplateDetail(t)!.exercises[0].sets.map((s) => [s.position, s.reps])).toEqual([[0, 10], [1, 10], [2, 10], [3, 10]]);
    setIsolationSets(curl, 99, 8);
    expect(getTemplateDetail(t)!.exercises[0].sets).toHaveLength(20);
    setIsolationSets(curl, 2, 8);
    expect(getTemplateDetail(t)!.exercises[0].sets).toHaveLength(2);
  });

  it('cleans percentages and rest that older templates left on isolation exercises', () => {
    const t = createTemplate('Old');
    const curl = addExercise(t, exerciseId('Dumbbell curl'));
    db.run('UPDATE template_set SET percent_of_1rm = 70 WHERE template_exercise_id = ?', [curl]);
    db.run('UPDATE template_exercise SET rest_seconds = 90 WHERE id = ?', [curl]);
    normalizeIsolation(t);
    const te = getTemplateDetail(t)!.exercises[0];
    expect(te.templateExercise.restSeconds).toBeNull();
    expect(te.sets[0].percentOf1rm).toBeNull();
  });

  it('clears percentages when a compound exercise is replaced by an isolation one', () => {
    const t = createTemplate('Mixed');
    const te = addExercise(t, exerciseId('Bench press'));
    updateSet(addSet(te, 5, 75), { percentOf1rm: 75 });
    replaceExercise(te, exerciseId('Dumbbell curl'));
    const detail = getTemplateDetail(t)!.exercises[0];
    expect(detail.exercise.name).toBe('Dumbbell curl');
    expect(detail.sets.every((s) => s.percentOf1rm === null)).toBe(true);
  });

  it('duplicates under a free name and rejects duplicate names readably', () => {
    const t = createTemplate('Upper');
    const te = addExercise(t, exerciseId('Bench press'));
    addSet(te, 3, 85);
    const copy = duplicateTemplate(t);
    const copy2 = duplicateTemplate(t);
    expect(listTemplateSummaries().map((s) => s.name)).toEqual(['Upper', 'Upper (copy 2)', 'Upper (copy)']);
    expect(getTemplateDetail(copy)!.exercises[0].sets.map((s) => [s.reps, s.percentOf1rm])).toEqual([[5, null], [3, 85]]);
    expect(copy2).not.toBe(copy);
    expect(() => createTemplate('Upper')).toThrow('A template named "Upper" already exists');
    expect(() => renameTemplate(copy, 'Upper')).toThrow(/already exists/);
  });

  it('deletes an unused template with its program slots and archives one used by a session', () => {
    const { programId, templateIds } = rotation('Upper', 'Lower');
    const used = templateIds[1];
    db.run('INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (?, 1, 2, ?, ?)', [
      used,
      '2026-01-01',
      '',
    ]);

    expect(removeTemplate(templateIds[0])).toBe('deleted');
    expect(slotTemplates(programId)).toEqual([used]);
    expect(removeTemplate(used)).toBe('archived');
    expect(listTemplateSummaries().map((t) => t.name)).toEqual([]);
    expect(listTemplateSummaries(true).map((t) => [t.name, t.archived])).toEqual([['Lower', true]]);
    expect(slotTemplates(programId)).toEqual([used]);
  });
});
