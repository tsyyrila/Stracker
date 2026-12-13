import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { listExercises, setOneRm } from '../../src/repo/library';
import {
  addDay, addSlot, addWeek, advance, createProgram, deleteProgram, duplicateProgram, getProgram, getProgramDetail,
  listPrograms, nextTemplateId, removeSlot, removeWeek, reorderSlots, setActive, setNextPosition, setProgramMax,
  setProgramNotes, setTrainingMaxPercent, setWeekName,
} from '../../src/repo/programs';
import {
  discard, finish, getHome, getInProgressId, getSession, getTemplatePreview, skip, startFromTemplate,
} from '../../src/repo/sessions';
import { updateSettings } from '../../src/repo/settings';
import {
  addExercise, createTemplate, duplicateTemplate, getTemplateDetail, listTemplateSummaries, removeTemplate,
  renameTemplate, setExerciseNotes, updateSet,
} from '../../src/repo/templates';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;
const SQUAT = () => exerciseId('Squat');
const BENCH = () => exerciseId('Bench press');
const CURL = () => exerciseId('Barbell curl');
const FRONT = () => exerciseId('Front squat');

/** An owned template with one exercise of `sets` [reps, percent, stepOffset]. */
function ownedDay(programId: number, name: string, lift: number, sets: [number, number | null, number?][]): number {
  const templateId = createTemplate(name, programId);
  const teId = addExercise(templateId, lift);
  db.run('DELETE FROM template_set WHERE template_exercise_id = ?', [teId]);
  sets.forEach(([reps, percent, offset], i) => {
    db.run(
      'INSERT INTO template_set (template_exercise_id, position, reps, percent_of_1rm, is_warmup, step_offset) VALUES (?, ?, ?, ?, 0, ?)',
      [teId, i, reps, percent, offset ?? 0],
    );
  });
  return templateId;
}

function block(name = 'Block') {
  const programId = createProgram(name, 'BLOCK');
  const t1 = ownedDay(programId, 'Week 1 Day 1', SQUAT(), [[5, 80]]);
  const t2 = ownedDay(programId, 'Week 1 Day 2', BENCH(), [[5, 70]]);
  const t3 = ownedDay(programId, 'Week 2 Day 1', SQUAT(), [[3, 90]]);
  addSlot(programId, t1, 1);
  addSlot(programId, t2, 1);
  addSlot(programId, t3, 2);
  return { programId, templates: [t1, t2, t3] };
}

const marker = (programId: number) => getProgram(programId)!.nextPosition;
const maxes = (programId: number) => getProgramDetail(programId)!.maxes.map((m) => [m.exerciseName, m.maxKg]);

describe('block program structure', () => {
  it('creates programs as rotations by default and as blocks on request', () => {
    const a = createProgram('A');
    const b = createProgram('B', 'BLOCK');
    expect(getProgram(a)!.kind).toBe('ROTATION');
    expect(getProgram(b)!.kind).toBe('BLOCK');
    expect(listPrograms().find((p) => p.id === b)).toMatchObject({ slotCount: 0, weekCount: 0 });
  });

  it('keeps slots week-major and labels days by place within the week', () => {
    const programId = createProgram('B', 'BLOCK');
    const t = [1, 2, 3, 4].map((n) => createTemplate(`T${n}`, programId));
    addSlot(programId, t[0], 1);
    addSlot(programId, t[2], 2);
    addSlot(programId, t[1], 1, 'Heavy');
    addSlot(programId, t[3], 2);
    const detail = getProgramDetail(programId)!;
    expect(detail.slots.map((s) => [s.templateId, s.week, s.dayName])).toEqual([
      [t[0], 1, 'Day 1'], [t[1], 1, 'Heavy'], [t[2], 2, 'Day 1'], [t[3], 2, 'Day 2'],
    ]);
    expect(detail.weeks.map((w) => w.title)).toEqual(['Week 1', 'Week 2']);
  });

  it('refuses a block slot without a week', () => {
    const programId = createProgram('B', 'BLOCK');
    expect(() => addSlot(programId, createTemplate('T', programId))).toThrow(/week/);
  });

  it('adds weeks and days, naming the owned templates', () => {
    const programId = createProgram('B', 'BLOCK');
    const week = addWeek(programId);
    expect(week).toBe(1);
    expect(addWeek(programId)).toBe(2);
    const day = addDay(programId, 1);
    addDay(programId, 1);
    addDay(programId, 2);
    const detail = getProgramDetail(programId)!;
    expect(detail.slots.map((s) => [s.templateName, s.dayName, s.owned])).toEqual([
      ['Week 1 Day 1', 'Day 1', true], ['Week 1 Day 2', 'Day 2', true], ['Week 2 Day 1', 'Day 1', true],
    ]);
    expect(detail.slots[0].templateId).toBe(day);
    expect(listTemplateSummaries()).toEqual([]);
  });

  it('inserts a day into an earlier week before later weeks and keeps the marker on its day', () => {
    const { programId, templates } = block();
    setNextPosition(programId, 2);
    addDay(programId, 1);
    const detail = getProgramDetail(programId)!;
    expect(detail.slots.map((s) => s.week)).toEqual([1, 1, 1, 2]);
    expect(detail.slots[marker(programId)].templateId).toBe(templates[2]);
  });

  it('titles weeks, with an empty title meaning "Week N"', () => {
    const { programId } = block();
    setWeekName(programId, 2, ' Peak ');
    expect(getProgramDetail(programId)!.weeks.map((w) => w.title)).toEqual(['Week 1', 'Peak']);
    setWeekName(programId, 2, '');
    expect(getProgramDetail(programId)!.weeks.map((w) => w.title)).toEqual(['Week 1', 'Week 2']);
  });

  it('stores notes and a validated training max percentage', () => {
    const { programId } = block();
    setProgramNotes(programId, '  Source: the author.  ');
    setTrainingMaxPercent(programId, 90);
    expect(getProgram(programId)).toMatchObject({ notes: 'Source: the author.', trainingMaxPercent: 90 });
    expect(() => setTrainingMaxPercent(programId, 0)).toThrow();
    expect(() => setTrainingMaxPercent(programId, 1001)).toThrow();
  });

  it('removes a day with its owned template and a week with its days, renumbering later weeks', () => {
    const { programId, templates } = block();
    setWeekName(programId, 2, 'Peak');
    removeSlot(getProgramDetail(programId)!.slots[1].id);
    expect(db.get('SELECT 1 FROM workout_template WHERE id = ?', [templates[1]])).toBeUndefined();

    removeWeek(programId, 1);
    const detail = getProgramDetail(programId)!;
    expect(detail.slots.map((s) => [s.templateId, s.week])).toEqual([[templates[2], 1]]);
    expect(detail.weeks).toEqual([{ week: 1, name: 'Peak', title: 'Peak' }]);
    expect(db.get('SELECT 1 FROM workout_template WHERE id = ?', [templates[0]])).toBeUndefined();
  });

  it('archives an owned template that history refers to instead of deleting it', () => {
    const { programId, templates } = block();
    db.run('UPDATE exercise SET one_rm_kg = 100 WHERE id = ?', [SQUAT()]);
    finish(startFromTemplate(templates[0]));
    removeSlot(getProgramDetail(programId)!.slots[0].id);
    expect(db.get<{ archived: number }>('SELECT archived FROM workout_template WHERE id = ?', [templates[0]])!.archived).toBe(1);
  });
});

describe('owned templates', () => {
  it('are hidden from the template list and may reuse a name in another program', () => {
    const a = createProgram('A', 'BLOCK');
    const b = createProgram('B', 'BLOCK');
    createTemplate('Shared');
    createTemplate('Day 1', a);
    createTemplate('Day 1', b);
    expect(listTemplateSummaries().map((t) => t.name)).toEqual(['Shared']);
    expect(() => createTemplate('Day 1', a)).toThrow(/already exists/);
    expect(() => createTemplate('Shared')).toThrow(/already exists/);
    createTemplate('Day 1');
  });

  it('are deleted with their program and never reach the "other templates" list', () => {
    const { programId, templates } = block();
    setActive(programId);
    expect(getHome().others).toEqual([]);
    deleteProgram(programId);
    expect(db.get('SELECT 1 FROM workout_template WHERE id = ?', [templates[0]])).toBeUndefined();
    expect(db.get('SELECT 1 FROM program_max WHERE program_id = ?', [programId])).toBeUndefined();
  });

  it('duplicating one gives a shared copy', () => {
    const { programId, templates } = block();
    const copy = duplicateTemplate(templates[0]);
    expect(getTemplateDetail(copy)!.template.programId).toBeNull();
    expect(listTemplateSummaries().map((t) => t.id)).toEqual([copy]);
    renameTemplate(templates[0], 'Renamed');
    expect(getProgramDetail(programId)!.slots[0].templateName).toBe('Renamed');
  });

  it('removing an owned template removes its day', () => {
    const { programId, templates } = block();
    removeTemplate(templates[1]);
    expect(getProgramDetail(programId)!.slots.map((s) => s.templateId)).toEqual([templates[0], templates[2]]);
  });
});

describe('the finite marker', () => {
  it('stops after the last day and reports completion', () => {
    const { programId, templates } = block();
    setActive(programId);
    advance();
    advance();
    expect(nextTemplateId()).toBe(templates[2]);
    advance();
    expect(marker(programId)).toBe(3);
    expect(nextTemplateId()).toBeNull();
    advance();
    skip();
    expect(marker(programId)).toBe(3);
    expect(getHome()).toMatchObject({ next: null, blockComplete: true, blockLabel: null });
  });

  it('completes when the last day is finished', () => {
    const { programId, templates } = block();
    setActive(programId);
    setNextPosition(programId, 2);
    finish(startFromTemplate(templates[2]));
    expect(marker(programId)).toBe(3);
  });

  it('stays complete through reorder and removal, and removing the marked last day completes it', () => {
    const { programId, templates } = block();
    setActive(programId);
    setNextPosition(programId, 2);
    removeSlot(getProgramDetail(programId)!.slots[2].id);
    expect(marker(programId)).toBe(2);
    expect(nextTemplateId()).toBeNull();
    reorderSlots(programId, getProgramDetail(programId)!.slots.map((s) => s.id).reverse());
    expect(marker(programId)).toBe(2);
    expect(templates).toHaveLength(3);
  });

  it('makes a day added after completion the next one', () => {
    const { programId } = block();
    setActive(programId);
    advance();
    advance();
    advance();
    const added = addDay(programId, 2);
    expect(nextTemplateId()).toBe(added);
  });

  it('still wraps a rotation', () => {
    const programId = createProgram('R');
    const t = [createTemplate('A'), createTemplate('B')];
    t.forEach((id) => addSlot(programId, id));
    advance();
    advance();
    expect(marker(programId)).toBe(0);
  });

  it('labels the next day "Week N · Day M"', () => {
    const { programId } = block();
    setActive(programId);
    expect(getHome().blockLabel).toBe('Week 1 · Day 1');
    setNextPosition(programId, 2);
    expect(getHome().blockLabel).toBe('Week 2 · Day 1');
  });
});

describe('program maxes', () => {
  it('snapshots compound maxes from the 1RM when slots are added, skipping isolation exercises', () => {
    setOneRm(SQUAT(), 140);
    setOneRm(CURL(), 30);
    const programId = createProgram('B', 'BLOCK');
    const t = createTemplate('D', programId);
    addExercise(t, SQUAT());
    addExercise(t, BENCH());
    addExercise(t, CURL());
    addSlot(programId, t, 1);
    expect(maxes(programId)).toEqual([['Bench press', null], ['Squat', 140]]);
  });

  it('gives an exercise added later its row from the 1RM at that moment', () => {
    const { programId, templates } = block();
    setOneRm(FRONT(), 100);
    addExercise(templates[0], FRONT());
    expect(maxes(programId)).toEqual([['Bench press', null], ['Front squat', 100], ['Squat', null]]);
    setOneRm(FRONT(), 110);
    expect(maxes(programId)).toEqual([['Bench press', null], ['Front squat', 100], ['Squat', null]]);
  });

  it('is edited per program and can be emptied', () => {
    const { programId } = block();
    setProgramMax(programId, SQUAT(), 150);
    expect(maxes(programId)).toEqual([['Bench press', null], ['Squat', 150]]);
    setProgramMax(programId, SQUAT(), null);
    expect(maxes(programId)[1]).toEqual(['Squat', null]);
    expect(() => setProgramMax(programId, SQUAT(), 0)).toThrow();
  });

  it('shows a template editor base from the program max times the training max', () => {
    const { programId, templates } = block();
    setProgramMax(programId, SQUAT(), 200);
    setTrainingMaxPercent(programId, 90);
    const detail = getTemplateDetail(templates[0])!;
    expect(detail.trainingMaxPercent).toBe(90);
    expect(detail.exercises[0].plannedMaxKg).toBe(180);
    setOneRm(SQUAT(), 999);
    expect(getTemplateDetail(templates[0])!.exercises[0].plannedMaxKg).toBe(180);
    const shared = createTemplate('Shared');
    addExercise(shared, SQUAT());
    expect(getTemplateDetail(shared)!.exercises[0].plannedMaxKg).toBe(999);
    expect(getTemplateDetail(shared)!.trainingMaxPercent).toBeNull();
  });
});

describe('weights of a started block day', () => {
  const firstWeight = (templateId: number) => getSession(startFromTemplate(templateId))!.exercises[0].sets[0].weightKg;

  it('use the program max, the training max percentage and the plate-step offset', () => {
    const programId = createProgram('B', 'BLOCK');
    const t = ownedDay(programId, 'D', SQUAT(), [[5, 80, 1], [5, 80, -1], [5, 80]]);
    addSlot(programId, t, 1);
    setActive(programId);
    setProgramMax(programId, SQUAT(), 200);
    setTrainingMaxPercent(programId, 90);
    const sets = getSession(startFromTemplate(t))!.exercises[0].sets;
    // 200 x 90% x 80% = 144 -> 145 with 2.5 kg steps
    expect(sets.map((s) => s.weightKg)).toEqual([147.5, 142.5, 145]);
  });

  it('ignore the exercise 1RM, including later edits, and fall back without a max', () => {
    const { programId, templates } = block();
    setActive(programId);
    setOneRm(SQUAT(), 300);
    expect(firstWeight(templates[0])).toBeNull();
    discard(getInProgressId()!);
    setProgramMax(programId, SQUAT(), 100);
    expect(firstWeight(templates[0])).toBe(80);
    expect(getTemplatePreview(templates[0])[0].oneRmKg).toBe(100);
  });

  it('count the offset in plate steps of the unit', () => {
    updateSettings({ unit: 'LB' });
    const programId = createProgram('B', 'BLOCK');
    const t = ownedDay(programId, 'D', BENCH(), [[5, 80, 1]]);
    addSlot(programId, t, 1);
    setActive(programId);
    setProgramMax(programId, BENCH(), 100);
    // 100 kg x 80% = 80 kg = 176.4 lb -> 175 lb, +5 lb
    expect(firstWeight(t)! / 0.45359237).toBeCloseTo(180, 6);
  });

  it('keep the 1RM resolution for a template that is not the next day of the active block', () => {
    const { programId, templates } = block();
    setActive(programId);
    setProgramMax(programId, SQUAT(), 100);
    setOneRm(SQUAT(), 200);
    expect(firstWeight(templates[2])).toBe(180);
  });

  it('keep the 1RM resolution for a rotation', () => {
    setOneRm(SQUAT(), 100);
    const programId = createProgram('R');
    const t = createTemplate('T');
    addExercise(t, SQUAT());
    updateSet(getTemplateDetail(t)!.exercises[0].sets[0].id, { percentOf1rm: 80 });
    addSlot(programId, t);
    expect(firstWeight(t)).toBe(80);
  });
});

describe('duplicating a program', () => {
  it('deep-copies owned templates with every prescription column, slots, weeks, notes, maxes and settings', () => {
    const { programId, templates } = block();
    setActive(programId);
    setProgramNotes(programId, 'Notes');
    setTrainingMaxPercent(programId, 90);
    setWeekName(programId, 1, 'Volume');
    setProgramMax(programId, SQUAT(), 180);
    const teId = getTemplateDetail(templates[0])!.exercises[0].templateExercise.id;
    setExerciseNotes(teId, 'Pause the first rep');
    const setId = getTemplateDetail(templates[0])!.exercises[0].sets[0].id;
    updateSet(setId, { repsMax: 8, amrap: true, rpeTarget: 8.5, optional: true, stepOffset: -1 });
    advance();

    const copyId = duplicateProgram(programId);
    const copy = getProgramDetail(copyId)!;
    expect(copy.program).toMatchObject({
      name: 'Block (copy)', kind: 'BLOCK', active: false, nextPosition: 0, notes: 'Notes', trainingMaxPercent: 90,
    });
    expect(copy.weeks.map((w) => w.title)).toEqual(['Volume', 'Week 2']);
    expect(copy.slots.map((s) => [s.week, s.dayName, s.owned, s.templateName])).toEqual([
      [1, 'Day 1', true, 'Week 1 Day 1'], [1, 'Day 2', true, 'Week 1 Day 2'], [2, 'Day 1', true, 'Week 2 Day 1'],
    ]);
    expect(copy.slots.map((s) => s.templateId).some((id) => templates.includes(id))).toBe(false);
    expect(copy.maxes.map((m) => [m.exerciseName, m.maxKg])).toEqual([['Bench press', null], ['Squat', 180]]);

    const copied = getTemplateDetail(copy.slots[0].templateId)!;
    expect(copied.template.programId).toBe(copyId);
    expect(copied.exercises[0].templateExercise.notes).toBe('Pause the first rep');
    expect(copied.exercises[0].sets[0]).toMatchObject({
      reps: 5, percentOf1rm: 80, repsMax: 8, amrap: true, rpeTarget: 8.5, optional: true, stepOffset: -1,
    });

    setProgramMax(copyId, SQUAT(), 50);
    expect(maxes(programId)[1]).toEqual(['Squat', 180]);
    deleteProgram(copyId);
    expect(getProgramDetail(programId)!.slots).toHaveLength(3);
  });

  it('keeps shared templates shared and copies a rotation', () => {
    const programId = createProgram('R');
    const shared = createTemplate('Upper');
    addSlot(programId, shared);
    const copy = getProgramDetail(duplicateProgram(programId, 'R2'))!;
    expect(copy.program.name).toBe('R2');
    expect(copy.slots.map((s) => [s.templateId, s.owned])).toEqual([[shared, false]]);
    expect(duplicateProgram(programId)).toBeGreaterThan(0);
    expect(listPrograms().map((p) => p.name)).toEqual(['R', 'R (copy)', 'R2']);
  });
});
