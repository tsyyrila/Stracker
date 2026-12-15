import { beforeEach, describe, expect, it, vi } from 'vitest';
import candito from '../../../seed/programs/candito-6-week.json';
import stronglifts from '../../../seed/programs/stronglifts-5x5.json';
import { openMemoryDb } from '../../src/db/connection';
import { fromDisplay, toDisplay } from '../../src/domain/units';
import { listExercises, setExerciseArchived, setOneRm } from '../../src/repo/library';
import { exportBackup, importBackup } from '../../src/repo/backup';
import { addFromLibrary, importProgram, listLibraryPrograms, type LibraryBlock } from '../../src/repo/programLibrary';
import { getProgram, getProgramDetail, listPrograms, setActive, setNextPosition, setProgramMax } from '../../src/repo/programs';
import { discard, getInProgressId, getSession, startFromTemplate } from '../../src/repo/sessions';
import { updateSettings } from '../../src/repo/settings';
import { getTemplateDetail, listTemplateSummaries } from '../../src/repo/templates';

const forced = vi.hoisted(() => ({ level: null as number | null }));
vi.mock('../../src/repo/progress', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/repo/progress')>();
  return { ...actual, getProgress: () => (forced.level === null ? actual.getProgress() : { ...actual.getProgress(), level: forced.level }) };
});

beforeEach(async () => {
  forced.level = null;
  await openMemoryDb();
});

const exerciseId = (name: string) => listExercises(true).find((e) => e.name === name)!.id;

const fixture: LibraryBlock = {
  name: 'Mini',
  kind: 'BLOCK',
  notes: 'Fixture.',
  maxes: ['Squat'],
  weeks: [
    {
      name: 'Heavy',
      days: [
        {
          label: 'Day A',
          exercises: [
            {
              exercise: 'squat',
              rest: 180,
              notes: 'Top set then back-offs.',
              sets: [
                { count: 1, reps: 3, repsMax: 5, amrap: true, rpe: 8.5, percent: 80, stepOffset: 1 },
                { count: 2, reps: 5, percent: 70, optional: true },
              ],
            },
            { exercise: 'Brand New Lift', sets: [{ count: 2, reps: 10 }] },
          ],
        },
      ],
    },
    { days: [{ exercises: [{ exercise: 'Barbell curl', rest: 90, sets: [{ reps: 12 }] }] }] },
  ],
};

describe('importProgram', () => {
  it('builds weeks, days, owned templates, sets, notes and settings', () => {
    const id = importProgram(fixture);
    const detail = getProgramDetail(id)!;
    expect(detail.program).toMatchObject({ name: 'Mini', kind: 'BLOCK', trainingMaxPercent: 100, notes: 'Fixture.' });
    expect(detail.weeks.map((w) => w.title)).toEqual(['Heavy', 'Week 2']);
    expect(detail.slots.map((s) => s.dayName)).toEqual(['Day A', 'Day 1']);
    expect(listTemplateSummaries(true)).toEqual([]);

    const day = getTemplateDetail(detail.slots[0].templateId)!;
    expect(day.template.name).toBe('Week 1 Day A');
    const [squat, fresh] = day.exercises;
    expect(squat.templateExercise).toMatchObject({ restSeconds: 180, notes: 'Top set then back-offs.' });
    expect(squat.sets).toHaveLength(3);
    expect(squat.sets[0]).toMatchObject({ reps: 3, repsMax: 5, amrap: true, rpeTarget: 8.5, percentOf1rm: 80, stepOffset: 1, optional: false });
    expect(squat.sets[2]).toMatchObject({ reps: 5, percentOf1rm: 70, optional: true, amrap: false, stepOffset: 0 });
    expect(fresh.sets).toHaveLength(2);
  });

  it('matches exercise names case-insensitively, creates missing ones and unarchives archived ones', () => {
    const squat = exerciseId('Squat');
    setExerciseArchived(squat, true);
    const before = listExercises(true).length;
    importProgram(fixture);
    expect(listExercises(true)).toHaveLength(before + 1);
    expect(listExercises(true).find((e) => e.id === squat)!.archived).toBe(false);
    expect(exerciseId('Brand New Lift')).toBeGreaterThan(0);
  });

  it('numbers a second copy and leaves the first alone', () => {
    const first = importProgram(fixture);
    const second = importProgram(fixture);
    expect(listPrograms().map((p) => p.name)).toEqual(['Mini', 'Mini (2)']);
    expect(getProgramDetail(first)!.slots).toHaveLength(2);
    expect(getProgramDetail(second)!.slots).toHaveLength(2);
  });

  it('leaves nothing behind when the file is bad', () => {
    const exercises = listExercises(true).length;
    const day = { label: 'Same', exercises: [{ exercise: 'Brand New Lift', sets: [{ reps: 5 }] }] };
    const bad: LibraryBlock = { ...fixture, weeks: [{ days: [day, day] }] };
    expect(() => importProgram(bad)).toThrow();
    expect(listPrograms()).toEqual([]);
    expect(listExercises(true)).toHaveLength(exercises);
  });
});

type SheetRow = [week: number, day: number, lift: string, weights: number[]];

/**
 * The author's spreadsheet (Inputs: lb, bench 225, squat 225, deadlift 320), its cached cell values per day and lift,
 * percentage sets only. The comment names the cells; "text" is a rule written under the lift instead of a cell.
 */
const LB_TABLE: SheetRow[] = [
  [1, 1, 'Squat', [180, 180, 180, 180]], // Week 1 C5 E5 G5 I5
  [1, 1, 'Deadlift', [255, 255]], // C6 E6
  [1, 2, 'Bench press', [115, 150, 170, 175]], // C12 E12 G12 I12
  [1, 3, 'Bench press', [115, 150, 170, 175]], // C21 E21 G21 I21
  [1, 4, 'Squat', [160, 160, 160, 160]], // C30 E30 G30 I30
  [1, 4, 'Deadlift', [225, 225]], // C31 E31
  [1, 5, 'Bench press', [180]], // C37
  [2, 1, 'Squat', [180, 185, 185, 185, 185, 185]], // Week 2 C5, then text A6: add 5 lb for 5 sets of 3
  [2, 2, 'Bench press', [165, 175, 185]], // C15 E15 G15
  [2, 3, 'Squat', [185, ...Array<number>(10).fill(175)]], // C24, then text A25: reduce by 10 lb (8 or 10 sets of 3)
  [2, 4, 'Bench press', [165, 175, 185]], // C36 E36 G36
  [2, 5, 'Bench press', [175]], // C45
  [3, 1, 'Squat', [195, 195, 195]], // Week 3 C5 E5 G5
  [3, 1, 'Deadlift', [280, 280]], // C6 E6
  [3, 2, 'Bench press', [190, 190, 190]], // C11 E11 G11
  [3, 3, 'Squat', [200]], // C19
  [3, 4, 'Bench press', [195, 195, 195]], // C25 E25 G25
  [4, 1, 'Squat', [200, 205, 210]], // Week 4 C5 E5 G5
  [4, 2, 'Bench press', [190, 200, 205]], // C12 E12 G12
  [4, 3, 'Squat', [210, 215]], // C21 E21
  [4, 3, 'Deadlift', [295, 305]], // C22 E22
  [4, 4, 'Bench press', [195, 205, 215]], // C28 E28 G28
  [5, 1, 'Squat', [220]], // Week 5 C5
  [5, 1, 'Deadlift', [215, 225, 230]], // C6 E6 G6
  [5, 2, 'Bench press', [220]], // C12
  [5, 3, 'Deadlift', [310]], // C21
];

/**
 * The same cells evaluated with the sheet's kg formulas (MROUND to 2.5 kg, offsets of 2.5 kg) for a 100 kg max,
 * for the sets that carry an offset. Week 4 day 2 is the one deliberate difference: the sheet's kg formula
 * subtracts 5 kg (82.5, 85, 90) while the program takes one step off in both units, as the lb numbers do.
 */
const KG_TABLE: SheetRow[] = [
  [2, 1, 'Squat', [80, 82.5, 82.5, 82.5, 82.5, 82.5]], // Week 2 C5, text A6: add 2.5 kg
  [2, 2, 'Bench press', [72.5, 77.5, 82.5]], // C15 E15 G15
  [2, 3, 'Squat', [82.5, ...Array<number>(10).fill(77.5)]], // C24, text A25: reduce by 5 kg
  [2, 5, 'Bench press', [77.5]], // C45
  [3, 1, 'Squat', [87.5, 87.5, 87.5]], // Week 3 C5 E5 G5
  [3, 1, 'Deadlift', [87.5, 87.5]], // C6 E6
  [3, 3, 'Squat', [90]], // C19
  [3, 4, 'Bench press', [87.5, 87.5, 87.5]], // C25 E25 G25 = C11 + 2.5
  [4, 1, 'Squat', [87.5, 90, 92.5]], // Week 4 C5 E5 G5
  [4, 2, 'Bench press', [85, 87.5, 90]], // C12 E12 G12, see above
  [4, 3, 'Squat', [92.5, 95]], // C21 E21
  [4, 3, 'Deadlift', [92.5, 95]], // C22 E22
  [5, 1, 'Deadlift', [67.5, 70, 72.5]], // Week 5 C6 E6 G6
];

const key = (week: number, day: number, lift: string) => `W${week}D${day} ${lift}`;

/** Imports the program, sets the maxes and starts every day in turn: the weights of the percentage sets per day and lift. */
function planWeights(unit: 'KG' | 'LB', maxes: Record<string, number>): Record<string, number[]> {
  updateSettings({ unit });
  const programId = addFromLibrary('candito-6-week');
  setActive(programId);
  for (const [lift, value] of Object.entries(maxes)) setProgramMax(programId, exerciseId(lift), fromDisplay(value, unit));
  const slots = getProgramDetail(programId)!.slots;
  const result: Record<string, number[]> = {};
  slots.forEach((slot, position) => {
    const day = slots.slice(0, position + 1).filter((s) => s.week === slot.week).length;
    setNextPosition(programId, position);
    const inProgress = getInProgressId();
    if (inProgress !== null) discard(inProgress);
    const template = getTemplateDetail(slot.templateId)!;
    const exercises = getSession(startFromTemplate(slot.templateId))!.exercises;
    template.exercises.forEach((te, i) => {
      const weights = te.sets.flatMap((set, n) =>
        set.percentOf1rm === null ? [] : [Math.round(toDisplay(exercises[i].sets[n].weightKg!, unit) * 100) / 100],
      );
      if (weights.length === 0) return;
      const k = key(slot.week!, day, te.exercise.name);
      result[k] = [...(result[k] ?? []), ...weights];
    });
  });
  return result;
}

describe('bundled Candito 6 Week', () => {
  it('is listed with its week and day counts', () => {
    const info = listLibraryPrograms().find((p) => p.key === 'candito-6-week')!;
    expect(info).toMatchObject({ name: 'Candito 6 Week Strength', kind: 'BLOCK', weekCount: 5, dayCount: 21 });
  });

  it('imports with its structure and notes', () => {
    const detail = getProgramDetail(addFromLibrary('candito-6-week'))!;
    expect(detail.weeks).toHaveLength(5);
    expect(detail.weeks.map((w) => detail.slots.filter((s) => s.week === w.week).length)).toEqual([5, 5, 4, 4, 3]);
    expect(detail.weeks.map((w) => w.title)).toEqual(candito.weeks.map((w) => w.name));
    expect(detail.program.notes).toBe(candito.notes);
    expect(getProgram(detail.program.id)!.kind).toBe('BLOCK');
    const notes = detail.slots.flatMap((s) => getTemplateDetail(s.templateId)!.exercises.map((e) => e.templateExercise.notes));
    expect(notes.filter(Boolean).length).toBeGreaterThan(10);
  });

  it('plans every percentage set as the spreadsheet does, in lb from its 225/225/320 example maxes', () => {
    const actual = planWeights('LB', { Squat: 225, 'Bench press': 225, Deadlift: 320 });
    expect(actual).toEqual(Object.fromEntries(LB_TABLE.map(([week, day, lift, weights]) => [key(week, day, lift), weights])));
    const sheetSets = LB_TABLE.reduce((sum, row) => sum + row[3].length, 0);
    expect(sheetSets).toBe((candito as unknown as LibraryBlock).weeks.flatMap((w) => w.days.flatMap((d) => d.exercises.flatMap((e) => e.sets)))
      .filter((set) => set.percent !== undefined)
      .reduce((sum, set) => sum + (set.count ?? 1), 0));
  });

  it('plans the sets with a plate-step offset in kg from a 100 kg max', () => {
    const actual = planWeights('KG', { Squat: 100, 'Bench press': 100, Deadlift: 100 });
    for (const [week, day, lift, weights] of KG_TABLE) expect(actual[key(week, day, lift)], key(week, day, lift)).toEqual(weights);
  });
});

describe('bundled StrongLifts 5×5', () => {
  const lifts = (templateId: number) =>
    getTemplateDetail(templateId)!.exercises.map((e) => [e.exercise.name, e.sets.map((s) => s.reps)]);
  const fives = (n: number) => Array<number>(n).fill(5);

  it('is listed as a two-workout rotation', () => {
    const info = listLibraryPrograms().find((p) => p.key === 'stronglifts-5x5')!;
    expect(info).toMatchObject({ name: 'StrongLifts 5×5', kind: 'ROTATION', dayCount: 2 });
  });

  it('imports a rotation of A then B with its sets and notes', () => {
    const detail = getProgramDetail(addFromLibrary('stronglifts-5x5'))!;
    expect(detail.program).toMatchObject({ name: 'StrongLifts 5×5', kind: 'ROTATION', notes: stronglifts.notes });
    expect(detail.slots.map((s) => s.dayName)).toEqual(['Workout A', 'Workout B']);
    const [a, b] = detail.slots.map((s) => s.templateId);
    expect(lifts(a)).toEqual([['Squat', fives(5)], ['Bench press', fives(5)], ['Barbell row', fives(5)]]);
    expect(lifts(b)).toEqual([['Squat', fives(5)], ['Overhead press', fives(5)], ['Deadlift', fives(1)]]);
    expect(getTemplateDetail(b)!.exercises[2].templateExercise.notes).toBe('One working set after warm-ups.');
  });

  it('plans every set at 75% and lists the five lifts as maxes, snapshotted from the 1RMs', () => {
    setOneRm(exerciseId('Squat'), 100);
    const detail = getProgramDetail(addFromLibrary('stronglifts-5x5'))!;
    const sets = detail.slots.flatMap((s) => getTemplateDetail(s.templateId)!.exercises.flatMap((e) => e.sets));
    expect(sets).toHaveLength(26);
    expect(sets.every((s) => s.percentOf1rm === 75)).toBe(true);
    expect(detail.maxes.map((m) => m.exerciseName)).toEqual(['Barbell row', 'Bench press', 'Deadlift', 'Overhead press', 'Squat']);
    expect(detail.maxes.map((m) => m.maxKg)).toEqual([null, null, null, null, 100]);
  });

  it('numbers a second copy without colliding on workout names', () => {
    addFromLibrary('stronglifts-5x5');
    const second = addFromLibrary('stronglifts-5x5');
    expect(listPrograms().map((p) => p.name)).toEqual(['StrongLifts 5×5', 'StrongLifts 5×5 (2)']);
    expect(getProgramDetail(second)!.slots).toHaveLength(2);
  });
});

describe('bundled programs and backup import', () => {
  it('stay listed and addable after importing a backup without programs', () => {
    const empty = exportBackup();
    addFromLibrary('candito-6-week');
    importBackup(empty);
    expect(listPrograms()).toEqual([]);
    expect(listLibraryPrograms().map((p) => p.name)).toContain('Candito 6 Week Strength');
    const id = addFromLibrary('candito-6-week');
    expect(getProgram(id)?.name).toBe('Candito 6 Week Strength');
  });
});

describe('bundled PPLUL', () => {
  const MAIN = ['Bench press', 'Squat', 'Seal row', 'Dumbbell shoulder press', 'Deadlift'];
  const summary = (sets: { reps: number; percentOf1rm: number | null; amrap: boolean }[]) =>
    sets.map((s) => `${s.reps}${s.amrap ? '+' : ''}@${s.percentOf1rm}`).join(' ');

  it('is listed as four weeks of five days', () => {
    const info = listLibraryPrograms().find((p) => p.key === 'pplul')!;
    expect(info).toMatchObject({ name: 'PPLUL', kind: 'BLOCK', weekCount: 4, dayCount: 20 });
  });

  it('gives the first lift of every day the four-week scheme and leaves the accessories alone', () => {
    const detail = getProgramDetail(addFromLibrary('pplul'))!;
    expect(detail.weeks.map((w) => w.title)).toEqual(['Week 1 – Volume', 'Week 2 – Build', 'Week 3 – Intensify', 'Week 4 – Peak']);
    const scheme = ['8@70 8@70 8@70 8@70', '6@77.5 6@77.5 6@77.5 6@77.5', '4@85 4@85 4@85 4@85 4@85', '1+@90 3@80 3@80'];
    const accessories: string[] = [];
    for (const week of detail.weeks) {
      const slots = detail.slots.filter((s) => s.week === week.week);
      expect(slots.map((s) => s.dayName)).toEqual(['Push', 'Legs', 'Pull', 'Upper', 'Lower']);
      const days = slots.map((s) => getTemplateDetail(s.templateId)!.exercises);
      expect(days.map((d) => d[0].exercise.name)).toEqual(MAIN);
      for (const d of days) expect(summary(d[0].sets)).toBe(scheme[week.week - 1]);
      accessories.push(
        days.map((d) => d.slice(1).filter((e) => e.exercise.name !== 'Weighted pull-up').map((e) => e.exercise.name + ' ' + summary(e.sets)).join('; ')).join(' | '),
      );
    }
    expect(new Set(accessories).size).toBe(1);
  });

  it('gives the weighted pull-up the same scheme and asks for a max of every percentage lift', () => {
    const detail = getProgramDetail(addFromLibrary('pplul'))!;
    const pullUps = detail.slots
      .filter((s) => s.dayName === 'Upper')
      .map((s) => getTemplateDetail(s.templateId)!.exercises.find((e) => e.exercise.name === 'Weighted pull-up')!);
    expect(pullUps.every((p) => p.exercise.type === 'COMPOUND')).toBe(true);
    expect(pullUps.map((p) => summary(p.sets))).toEqual([
      '8@70 8@70 8@70 8@70', '6@77.5 6@77.5 6@77.5 6@77.5', '4@85 4@85 4@85 4@85 4@85', '1+@90 3@80 3@80',
    ]);
    expect(detail.maxes).toHaveLength(14);
    expect(detail.maxes.map((m) => m.exerciseName)).toEqual(expect.arrayContaining(MAIN));
  });
});

describe('level-gated programs', () => {
  const day = (programId: number, week: number | null, index: number) => {
    const slots = getProgramDetail(programId)!.slots.filter((s) => s.week === week);
    return getTemplateDetail(slots[index].templateId)!;
  };
  const sets = (d: ReturnType<typeof day>, i: number) => d.exercises[i].sets.map((x) => [x.reps, x.percentOf1rm, x.amrap, x.stepOffset]);

  it('lists six programs with their opening levels', () => {
    const infos = listLibraryPrograms();
    expect(infos).toHaveLength(6);
    expect(Object.fromEntries(infos.map((p) => [p.key, p.minLevel]))).toEqual({
      '531-bbb': 20, 'candito-6-week': 1, pplul: 1, 'smolov-jr': 50, 'stronglifts-5x5': 1, 'texas-method': 30,
    });
  });

  it('refuses a locked program below its level and allows it from that level', () => {
    expect(() => addFromLibrary('531-bbb')).toThrow('Unlocks at level 20');
    forced.level = 49;
    expect(() => addFromLibrary('smolov-jr')).toThrow('Unlocks at level 50');
    expect(listPrograms()).toEqual([]);
    forced.level = 50;
    expect(getProgram(addFromLibrary('smolov-jr'))?.name).toBe('Smolov Jr.');
  });

  it('builds 5/3/1 Boring But Big with plus sets, 5 x 10 at 50% of the training max and assistance', () => {
    forced.level = 20;
    const id = addFromLibrary('531-bbb');
    const detail = getProgramDetail(id)!;
    expect(detail.weeks).toHaveLength(4);
    expect(detail.slots).toHaveLength(16);
    const press = day(id, 3, 0);
    expect(press.exercises.map((e) => e.exercise.name)).toEqual(['Overhead press', 'Lat pulldown']);
    expect(sets(press, 0).slice(0, 3)).toEqual([[5, 67.5, false, 0], [3, 76.5, false, 0], [1, 85.5, true, 0]]);
    expect(sets(press, 0)).toHaveLength(8);
    expect(sets(press, 0)[7]).toEqual([10, 45, false, 0]);
    expect(sets(day(id, 4, 3), 0)).toEqual([[5, 36, false, 0], [5, 45, false, 0], [5, 54, false, 0]]);
    expect(detail.maxes.map((m) => m.exerciseName).sort()).toEqual(['Bench press', 'Deadlift', 'Overhead press', 'Squat']);
  });

  it('builds the Texas Method as a rotation of volume, recovery and intensity days', () => {
    forced.level = 30;
    const detail = getProgramDetail(addFromLibrary('texas-method'))!;
    expect(detail.program.kind).toBe('ROTATION');
    expect(detail.slots.map((s) => s.dayName)).toEqual(['Volume day', 'Recovery day', 'Intensity day']);
    const volume = getTemplateDetail(detail.slots[0].templateId)!;
    expect(volume.exercises.map((e) => e.exercise.name)).toEqual(['Squat', 'Bench press', 'Deadlift']);
    expect(sets(volume, 0)).toEqual(Array(5).fill([5, 77.5, false, 0]));
    expect(sets(volume, 2)).toEqual([[5, 82.5, false, 0]]);
  });

  it('steps Smolov Jr. up a plate each week', () => {
    forced.level = 50;
    const id = addFromLibrary('smolov-jr');
    expect(getProgramDetail(id)!.slots).toHaveLength(12);
    const third = day(id, 3, 3);
    expect(sets(third, 0)).toEqual(Array(10).fill([3, 85, false, 2]));
    expect(sets(day(id, 1, 0), 0)).toEqual(Array(6).fill([6, 70, false, 0]));
    expect(sets(day(id, 2, 1), 0)).toEqual(Array(7).fill([5, 75, false, 1]));
  });
});
