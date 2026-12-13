import { beforeEach, describe, expect, it } from 'vitest';
import candito from '../../../seed/programs/candito-6-week.json';
import { openMemoryDb } from '../../src/db/connection';
import { fromDisplay, toDisplay } from '../../src/domain/units';
import { listExercises, setExerciseArchived } from '../../src/repo/library';
import { addFromLibrary, importProgram, listLibraryPrograms, type LibraryProgram } from '../../src/repo/programLibrary';
import { getProgram, getProgramDetail, listPrograms, setActive, setNextPosition, setProgramMax } from '../../src/repo/programs';
import { discard, getInProgressId, getSession, startFromTemplate } from '../../src/repo/sessions';
import { updateSettings } from '../../src/repo/settings';
import { getTemplateDetail, listTemplateSummaries } from '../../src/repo/templates';

beforeEach(async () => {
  await openMemoryDb();
});

const exerciseId = (name: string) => listExercises(true).find((e) => e.name === name)!.id;

const fixture: LibraryProgram = {
  name: 'Mini',
  kind: 'BLOCK',
  trainingMaxPercent: 90,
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
    expect(detail.program).toMatchObject({ name: 'Mini', kind: 'BLOCK', trainingMaxPercent: 90, notes: 'Fixture.' });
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
    const bad: LibraryProgram = { ...fixture, weeks: [{ days: [day, day] }] };
    expect(() => importProgram(bad)).toThrow();
    expect(listPrograms()).toEqual([]);
    expect(listExercises(true)).toHaveLength(exercises);
  });
});

describe('bundled Candito 6 Week', () => {
  it('is listed with its week and day counts', () => {
    const info = listLibraryPrograms().find((p) => p.key === 'candito-6-week')!;
    expect(info).toMatchObject({ name: 'Candito 6 Week Strength', weekCount: 5, dayCount: 21 });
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

  it('plans the spreadsheet weights from 225/225/320 lb maxes', () => {
    updateSettings({ unit: 'LB' });
    const programId = addFromLibrary('candito-6-week');
    setActive(programId);
    setProgramMax(programId, exerciseId('Squat'), fromDisplay(225, 'LB'));
    setProgramMax(programId, exerciseId('Bench press'), fromDisplay(225, 'LB'));
    setProgramMax(programId, exerciseId('Deadlift'), fromDisplay(320, 'LB'));
    const days = getProgramDetail(programId)!.slots;

    function planned(week: number, day: number, exercise: number): number[] {
      const position = days.findIndex((s) => s.week === week && days.filter((o) => o.week === week).indexOf(s) === day - 1);
      setNextPosition(programId, position);
      const inProgress = getInProgressId();
      if (inProgress !== null) discard(inProgress);
      const sets = getSession(startFromTemplate(days[position].templateId))!.exercises[exercise].sets;
      return sets.map((s) => Math.round(toDisplay(s.weightKg!, 'LB') * 100) / 100);
    }

    expect(planned(1, 1, 0)).toEqual([180, 180, 180, 180]);
    expect(planned(2, 1, 1)[0]).toBe(185);
    expect(planned(2, 3, 1)[0]).toBe(175);
    expect(planned(4, 2, 0)).toEqual([190, 200, 205]);
    expect(planned(5, 3, 0)).toEqual([310]);
  });
});
