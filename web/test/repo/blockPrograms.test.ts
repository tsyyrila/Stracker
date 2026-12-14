import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { listExercises, setOneRm } from '../../src/repo/library';
import {
  addDay, addSlot, addWeek, adjustWeekPercent, advance, copyWeek, getPlannedSetsForWeek, listWeekPercentLifts, createProgram, deleteProgram, duplicateProgram, getProgram, getProgramDetail,
  listPrograms, nextTemplateId, removeSlot, removeWeek, reorderSlots, setActive, setNextPosition, setProgramMax,
  setProgramNotes, setWeekName,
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

// The app fixes the training max at 100%; the formulas still take a percentage, so these tests set one directly.
const setTrainingMaxPercent = (programId: number, percent: number) =>
  db.run('UPDATE program SET training_max_percent = ? WHERE id = ?', [percent, programId]);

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

  it('stores trimmed notes and starts at a training max of 100%', () => {
    const { programId } = block();
    setProgramNotes(programId, '  Source: the author.  ');
    expect(getProgram(programId)).toMatchObject({ notes: 'Source: the author.', trainingMaxPercent: 100 });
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

  it('stays complete when a day is added, a slot is added or a week is copied', () => {
    const { programId, templates } = block();
    setActive(programId);
    setNextPosition(programId, 3);
    expect(marker(programId)).toBe(3);
    addDay(programId, 2);
    expect(marker(programId)).toBe(4);
    addDay(programId, 1);
    expect(marker(programId)).toBe(5);
    addSlot(programId, templates[0], 1);
    expect(marker(programId)).toBe(6);
    copyWeek(programId, 1);
    expect(marker(programId)).toBe(getProgramDetail(programId)!.slots.length);
    expect(nextTemplateId()).toBeNull();
  });

  it('accepts the slot count as the marker of a block but not of a rotation', () => {
    const { programId } = block();
    setNextPosition(programId, 3);
    expect(marker(programId)).toBe(3);
    setNextPosition(programId, 9);
    expect(marker(programId)).toBe(3);
    const rotation = createProgram('R');
    addSlot(rotation, createTemplate('A'));
    addSlot(rotation, createTemplate('B'));
    setNextPosition(rotation, 2);
    expect(marker(rotation)).toBe(1);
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

describe('the marker when its day is removed', () => {
  /** Three weeks of five days; the marker sits on week 2 day 3. */
  function fiveDayWeeks() {
    const programId = createProgram('B', 'BLOCK');
    const days = [1, 2, 3].map((week) => [1, 2, 3, 4, 5].map(() => addDay(programId, week)));
    setActive(programId);
    setNextPosition(programId, 7);
    return { programId, days };
  }
  const markedTemplate = (programId: number) => getProgramDetail(programId)!.slots[marker(programId)]?.templateId;

  it('moves to the first day after a removed week', () => {
    const { programId, days } = fiveDayWeeks();
    removeWeek(programId, 2);
    expect(marker(programId)).toBe(5);
    expect(markedTemplate(programId)).toBe(days[2][0]);
  });

  it('stays on the same day when an earlier week is removed', () => {
    const { programId, days } = fiveDayWeeks();
    removeWeek(programId, 1);
    expect(marker(programId)).toBe(2);
    expect(markedTemplate(programId)).toBe(days[1][2]);
  });

  it('moves to the next day when the marked day is removed', () => {
    const { programId, days } = fiveDayWeeks();
    removeSlot(getProgramDetail(programId)!.slots[7].id);
    expect(marker(programId)).toBe(7);
    expect(markedTemplate(programId)).toBe(days[1][3]);
  });

  it('does the same when a shared template is deleted from its days', () => {
    const programId = createProgram('B', 'BLOCK');
    const shared = createTemplate('Shared');
    const other = createTemplate('Other');
    [other, shared, other, shared, other].forEach((t) => addSlot(programId, t, 1));
    setNextPosition(programId, 1);
    removeTemplate(shared);
    expect(getProgramDetail(programId)!.slots.map((x) => x.templateId)).toEqual([other, other, other]);
    expect(marker(programId)).toBe(1);
  });

  it('completes the block when only earlier days are left', () => {
    const { programId } = block();
    setNextPosition(programId, 2);
    removeSlot(getProgramDetail(programId)!.slots[2].id);
    expect(marker(programId)).toBe(2);
  });
});

describe('addDay', () => {
  it('takes the lowest day number not used in the week', () => {
    const programId = createProgram('B', 'BLOCK');
    addDay(programId, 1);
    addDay(programId, 1);
    addDay(programId, 1);
    removeSlot(getProgramDetail(programId)!.slots[1].id);
    addDay(programId, 1);
    const slots = getProgramDetail(programId)!.slots;
    expect(slots.map((x) => [x.dayName, x.templateName])).toEqual([
      ['Day 1', 'Week 1 Day 1'], ['Day 3', 'Week 1 Day 3'], ['Day 2', 'Week 1 Day 2'],
    ]);
  });
});

describe('addSlot', () => {
  it('refuses a template owned by another program', () => {
    const a = createProgram('A', 'BLOCK');
    const b = createProgram('B', 'BLOCK');
    const owned = createTemplate('Owned', a);
    expect(() => addSlot(b, owned, 1)).toThrow(/another program/);
    expect(getProgramDetail(b)!.slots).toEqual([]);
    expect(() => addSlot(a, owned, 1)).not.toThrow();
  });
});

describe('program maxes', () => {
  const setPercent = (templateId: number, exercise: number, percent: number) =>
    updateSet(getTemplateDetail(templateId)!.exercises.find((e) => e.exercise.id === exercise)!.sets[0].id, { percentOf1rm: percent });

  it('snapshots compound lifts with a percentage set from the 1RM, skipping isolation lifts and sets without one', () => {
    setOneRm(SQUAT(), 140);
    setOneRm(CURL(), 30);
    setOneRm(FRONT(), 100);
    const programId = createProgram('B', 'BLOCK');
    const t = createTemplate('D', programId);
    for (const lift of [SQUAT(), BENCH(), CURL(), FRONT()]) addExercise(t, lift);
    setPercent(t, SQUAT(), 80);
    setPercent(t, BENCH(), 70);
    addSlot(programId, t, 1);
    expect(maxes(programId)).toEqual([['Bench press', null], ['Squat', 140]]);
    expect(getProgramDetail(programId)!.maxes.map((m) => m.exerciseName)).not.toContain('Front squat');
  });

  it('gives a lift its row from the 1RM when its first percentage is set, and never moves it afterwards', () => {
    const { programId, templates } = block();
    setOneRm(FRONT(), 100);
    addExercise(templates[0], FRONT());
    expect(maxes(programId)).toEqual([['Bench press', null], ['Squat', null]]);
    setPercent(templates[0], FRONT(), 75);
    expect(maxes(programId)).toEqual([['Bench press', null], ['Front squat', 100], ['Squat', null]]);
    setOneRm(FRONT(), 110);
    expect(maxes(programId)).toEqual([['Bench press', null], ['Front squat', 100], ['Squat', null]]);
  });

  it('keeps listing a lift without a percentage set once it has a max', () => {
    const { programId, templates } = block();
    addExercise(templates[0], FRONT());
    setProgramMax(programId, FRONT(), 90);
    expect(maxes(programId)).toEqual([['Bench press', null], ['Front squat', 90], ['Squat', null]]);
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

  it('takes the planned max of a shared template from the active block when it is that block\'s next day', () => {
    createProgram('R');
    const programId = createProgram('B', 'BLOCK');
    const shared = createTemplate('Shared');
    addExercise(shared, SQUAT());
    const later = ownedDay(programId, 'Later', BENCH(), [[5, 80]]);
    addSlot(programId, shared, 1);
    addSlot(programId, later, 1);
    setOneRm(SQUAT(), 300);
    setProgramMax(programId, SQUAT(), 200);
    setTrainingMaxPercent(programId, 90);
    expect(getTemplateDetail(shared)!.exercises[0].plannedMaxKg).toBe(300);

    setActive(programId);
    expect(getTemplateDetail(shared)!.exercises[0].plannedMaxKg).toBe(180);
    expect(getTemplateDetail(shared)!.trainingMaxPercent).toBe(90);

    advance();
    expect(getTemplateDetail(shared)!.exercises[0].plannedMaxKg).toBe(300);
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

  it('start a percentage set without a weight when the program max is empty, even with history', () => {
    const { programId, templates } = block();
    setActive(programId);
    const sessionId = db.run(
      'INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes) VALUES (NULL, 1, 2, ?, ?)',
      ['2026-01-05', ''],
    ).lastInsertRowid;
    const exerciseRow = db.run('INSERT INTO session_exercise (session_id, exercise_id, position) VALUES (?, ?, 0)', [
      sessionId,
      SQUAT(),
    ]).lastInsertRowid;
    db.run('INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, is_warmup, is_completed) VALUES (?, 0, 120, 5, 0, 1)', [
      exerciseRow,
    ]);
    expect(firstWeight(templates[0])).toBeNull();
    discard(getInProgressId()!);
    setProgramMax(programId, SQUAT(), 100);
    expect(firstWeight(templates[0])).toBe(80);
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

  it('keep the 1RM resolution for a workout picked outside the active program', () => {
    setOneRm(SQUAT(), 100);
    createProgram('R');
    const t = createTemplate('T');
    addExercise(t, SQUAT());
    updateSet(getTemplateDetail(t)!.exercises[0].sets[0].id, { percentOf1rm: 75 });
    expect(firstWeight(t)).toBe(75);
  });
});

describe('weights of a started training cycle workout', () => {
  const firstWeight = (templateId: number) => getSession(startFromTemplate(templateId))!.exercises[0].sets[0].weightKg;

  /** A cycle with one shared workout holding a 75% squat set; the cycle is the active program when `active`. */
  function cycle(active = true) {
    createProgram('Other');
    const programId = createProgram('R');
    const t = createTemplate('T');
    addExercise(t, SQUAT());
    updateSet(getTemplateDetail(t)!.exercises[0].sets[0].id, { percentOf1rm: 75 });
    addSlot(programId, t);
    if (active) setActive(programId);
    return { programId, t };
  }

  it('use the program max of the active cycle, ignoring later 1RM edits', () => {
    const { programId, t } = cycle();
    setProgramMax(programId, SQUAT(), 100);
    setOneRm(SQUAT(), 200);
    expect(firstWeight(t)).toBe(75);
    expect(getTemplatePreview(t)[0].oneRmKg).toBe(100);
    expect(getTemplateDetail(t)!.exercises[0].plannedMaxKg).toBe(100);
  });

  it('apply the training max percentage of the cycle', () => {
    const { programId, t } = cycle();
    setProgramMax(programId, SQUAT(), 100);
    setTrainingMaxPercent(programId, 90);
    expect(firstWeight(t)).toBe(67.5);
  });

  it('use the 1RM for a lift without a program max', () => {
    const { programId, t } = cycle();
    db.run('DELETE FROM program_max WHERE program_id = ?', [programId]);
    setOneRm(SQUAT(), 120);
    expect(firstWeight(t)).toBe(90);
    expect(getTemplatePreview(t)[0].oneRmKg).toBe(120);
  });

  it('start without a weight when the program max is empty', () => {
    const { programId, t } = cycle();
    setOneRm(SQUAT(), 120);
    setProgramMax(programId, SQUAT(), null);
    expect(firstWeight(t)).toBeNull();
  });

  it('use the 1RM when the cycle is not the active program', () => {
    const { programId, t } = cycle(false);
    setProgramMax(programId, SQUAT(), 100);
    setOneRm(SQUAT(), 200);
    expect(firstWeight(t)).toBe(150);
    expect(getTemplatePreview(t)[0].oneRmKg).toBe(200);
  });

  it('take the maxes of the active program when a template is shared between cycles', () => {
    const { programId, t } = cycle(false);
    const second = createProgram('R2');
    addSlot(second, t);
    setProgramMax(programId, SQUAT(), 100);
    setProgramMax(second, SQUAT(), 200);
    setActive(second);
    expect(firstWeight(t)).toBe(150);
  });

  it('list the maxes of a cycle on its detail', () => {
    const { programId } = cycle();
    expect(maxes(programId)).toEqual([['Squat', null]]);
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

  it('copies the maxes of a training cycle', () => {
    const programId = createProgram('R');
    const t = createTemplate('T');
    addExercise(t, SQUAT());
    updateSet(getTemplateDetail(t)!.exercises[0].sets[0].id, { percentOf1rm: 75 });
    addSlot(programId, t);
    setProgramMax(programId, SQUAT(), 110);
    const copyId = duplicateProgram(programId);
    expect(maxes(copyId)).toEqual([['Squat', 110]]);
    setProgramMax(copyId, SQUAT(), 50);
    expect(maxes(programId)).toEqual([['Squat', 110]]);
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

describe('copyWeek', () => {
  it('inserts a deep copy after the week and renumbers later weeks', () => {
    const { programId, templates } = block();
    setWeekName(programId, 1, 'Volume');
    setWeekName(programId, 2, 'Peak');
    db.run(
      'UPDATE template_set SET reps_max = 6, amrap = 1, rpe_target = 8.5, optional = 1, step_offset = -1 WHERE template_exercise_id IN (SELECT id FROM template_exercise WHERE template_id = ?)',
      [templates[0]],
    );
    setExerciseNotes(db.get<{ id: number }>('SELECT id FROM template_exercise WHERE template_id = ?', [templates[0]])!.id, 'Back off');
    expect(copyWeek(programId, 1)).toBe(2);

    const detail = getProgramDetail(programId)!;
    expect(detail.weeks.map((w) => w.title)).toEqual(['Volume', 'Volume (copy)', 'Peak']);
    expect(detail.slots.map((s) => [s.week, s.dayName])).toEqual([[1, 'Day 1'], [1, 'Day 2'], [2, 'Day 1'], [2, 'Day 2'], [3, 'Day 1']]);
    const copy = detail.slots[2];
    expect(copy.owned).toBe(true);
    expect(copy.templateId).not.toBe(templates[0]);
    const original = getTemplateDetail(templates[0])!.exercises[0];
    const copied = getTemplateDetail(copy.templateId)!.exercises[0];
    expect(copied.templateExercise.notes).toBe('Back off');
    expect(copied.sets.map((x) => ({ ...x, id: 0, templateExerciseId: 0 }))).toEqual(
      original.sets.map((x) => ({ ...x, id: 0, templateExerciseId: 0 })),
    );
    expect(copied.sets[0]).toMatchObject({ repsMax: 6, amrap: true, rpeTarget: 8.5, optional: true, stepOffset: -1 });
  });

  it('renames the copy and the shifted weeks whose titles carry their number', () => {
    const programId = createProgram('B', 'BLOCK');
    ['Week 1 – Base', 'Week 2 – Peak', 'Week 3 – Taper', 'Deload'].forEach((name, i) => {
      addSlot(programId, createTemplate(`T${i}`, programId), i + 1);
      setWeekName(programId, i + 1, name);
    });
    copyWeek(programId, 2);
    const titles = () => getProgramDetail(programId)!.weeks.map((w) => w.title);
    expect(titles()).toEqual(['Week 1 – Base', 'Week 2 – Peak', 'Week 3 – Peak (copy)', 'Week 4 – Taper', 'Deload']);

    setWeekName(programId, 3, 'Week 3 – Peak, lighter');
    removeWeek(programId, 2);
    expect(titles()).toEqual(['Week 1 – Base', 'Week 2 – Peak, lighter', 'Week 3 – Taper', 'Deload']);
  });

  it('leaves an untitled week untitled and keeps the marker on its slot', () => {
    const { programId, templates } = block();
    setNextPosition(programId, 2);
    copyWeek(programId, 1);
    expect(getProgramDetail(programId)!.weeks.map((w) => w.name)).toEqual(['', '', '']);
    expect(marker(programId)).toBe(4);
    expect(getProgramDetail(programId)!.slots[4].templateId).toBe(templates[2]);
  });

  it('references shared templates and rejects rotations and unknown weeks', () => {
    const programId = createProgram('B', 'BLOCK');
    const shared = createTemplate('Shared');
    addSlot(programId, shared, 1);
    copyWeek(programId, 1);
    expect(getProgramDetail(programId)!.slots.map((s) => [s.templateId, s.owned])).toEqual([[shared, false], [shared, false]]);
    expect(() => copyWeek(programId, 9)).toThrow();
    expect(() => copyWeek(createProgram('R'), 1)).toThrow();
  });
});

describe('adjustWeekPercent', () => {
  it('shifts only that lift in that week and skips sets without a percentage', () => {
    const programId = createProgram('B', 'BLOCK');
    const w1 = ownedDay(programId, 'W1', SQUAT(), [[5, 80], [5, null], [5, 85]]);
    const w1bench = ownedDay(programId, 'W1b', BENCH(), [[5, 70]]);
    const w2 = ownedDay(programId, 'W2', SQUAT(), [[5, 80]]);
    addSlot(programId, w1, 1);
    addSlot(programId, w1bench, 1);
    addSlot(programId, w2, 2);
    const percents = (t: number) => getTemplateDetail(t)!.exercises[0].sets.map((x) => x.percentOf1rm);

    expect(adjustWeekPercent(programId, 1, SQUAT(), 2.5)).toBe(2);
    expect(percents(w1)).toEqual([82.5, null, 87.5]);
    expect(percents(w1bench)).toEqual([70]);
    expect(percents(w2)).toEqual([80]);
    expect(adjustWeekPercent(programId, 1, SQUAT(), -5)).toBe(2);
    expect(percents(w1)).toEqual([77.5, null, 82.5]);
  });

  it('clamps to 0.1 to 1000 and counts only sets that changed', () => {
    const programId = createProgram('B', 'BLOCK');
    const t = ownedDay(programId, 'W1', SQUAT(), [[5, 5], [5, 990], [5, 1000]]);
    addSlot(programId, t, 1);
    const percents = () => getTemplateDetail(t)!.exercises[0].sets.map((x) => x.percentOf1rm);
    expect(adjustWeekPercent(programId, 1, SQUAT(), 50)).toBe(2);
    expect(percents()).toEqual([55, 1000, 1000]);
    expect(adjustWeekPercent(programId, 1, SQUAT(), -5000)).toBe(3);
    expect(percents()).toEqual([0.1, 0.1, 0.1]);
  });

  it('ignores shared templates and lists only lifts with percentages', () => {
    const programId = createProgram('B', 'BLOCK');
    const shared = createTemplate('Shared');
    addSlot(programId, shared, 1);
    const owned = ownedDay(programId, 'W1', SQUAT(), [[5, 80]]);
    const curls = ownedDay(programId, 'W1c', CURL(), [[10, null]]);
    addSlot(programId, owned, 1);
    addSlot(programId, curls, 1);
    expect(listWeekPercentLifts(programId, 1).map((l) => l.name)).toEqual(['Squat']);
    expect(listWeekPercentLifts(programId, 2)).toEqual([]);
  });
});

describe('getPlannedSetsForWeek', () => {
  it('counts only the sets of the chosen week', () => {
    const { programId } = block();
    const sets = (week: number) => getPlannedSetsForWeek(programId, week).reduce((sum, m) => sum + m.sets, 0);
    expect(sets(1)).toBeGreaterThan(sets(2));
    expect(sets(3)).toBe(0);
    const all = getProgramDetail(programId)!.planned.reduce((sum, m) => sum + m.sets, 0);
    expect(sets(1) + sets(2)).toBe(all);
  });
});
