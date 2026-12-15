import { beforeEach, describe, expect, it } from 'vitest';
import { openMemoryDb } from '../../src/db/connection';
import type { TrackedDb } from '../../src/db/sqlite';
import { getRecords, getTrainingDays, getYearReview } from '../../src/repo/extras';
import { listExercises } from '../../src/repo/library';

let db: TrackedDb;
beforeEach(async () => {
  db = await openMemoryDb();
});

const exerciseId = (name: string) => listExercises().find((e) => e.name === name)!.id;

interface SetSpec { kg?: number | null; reps?: number; warmup?: boolean; done?: boolean }
let nextStart = 1000;

function session(date: string, sets: SetSpec[], opts: { name?: string; finished?: boolean } = {}): number {
  const id = db.run(
    "INSERT INTO workout_session (started_at, finished_at, local_date, notes) VALUES (?, ?, ?, '')",
    [nextStart++, opts.finished === false ? null : 2000, date],
  ).lastInsertRowid;
  const seId = db.run(
    'INSERT INTO session_exercise (session_id, exercise_id, position) VALUES (?, ?, 0)',
    [id, exerciseId(opts.name ?? 'Bench press')],
  ).lastInsertRowid;
  sets.forEach((x, i) => db.run(
    'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, is_warmup, is_completed) VALUES (?, ?, ?, ?, ?, ?)',
    [seId, i, x.kg === undefined ? 60 : x.kg, x.reps ?? 5, x.warmup ? 1 : 0, x.done === false ? 0 : 1],
  ));
  return id;
}

describe('getTrainingDays', () => {
  it('sums working sets per day from the date on and skips warmups, open sessions and empty days', () => {
    session('2026-03-01', [{}]);
    session('2026-03-02', [{}, {}, { warmup: true }, { done: false }]);
    session('2026-03-02', [{}], { name: 'Squat' });
    session('2026-03-03', [{ warmup: true }]);
    session('2026-03-04', [{}], { finished: false });
    expect(getTrainingDays('2026-03-02')).toEqual([{ localDate: '2026-03-02', workSets: 3 }]);
    expect(getTrainingDays('2026-01-01').map((d) => d.localDate)).toEqual(['2026-03-01', '2026-03-02']);
  });
});

describe('getRecords', () => {
  const summary = () => getRecords().map((r) => [r.localDate, r.exerciseName, r.kind, r.valueKg, r.previousKg]);

  it('counts the first session of an exercise as a baseline, not a record', () => {
    session('2026-03-01', [{ kg: 100, reps: 5 }]);
    expect(getRecords()).toEqual([]);
  });

  it('records a heavier set, newest first', () => {
    session('2026-03-01', [{ kg: 100, reps: 5 }]);
    session('2026-03-08', [{ kg: 105, reps: 5 }]);
    session('2026-03-15', [{ kg: 110, reps: 3 }]);
    expect(summary()).toEqual([
      ['2026-03-15', 'Bench press', 'weight', 110, 105],
      ['2026-03-08', 'Bench press', 'weight', 105, 100],
    ]);
  });

  it('records an estimated 1RM gain at the same weight and ignores ties', () => {
    session('2026-03-01', [{ kg: 100, reps: 5 }]);
    session('2026-03-08', [{ kg: 100, reps: 5 }]);
    session('2026-03-15', [{ kg: 100, reps: 8 }]);
    const records = getRecords();
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ localDate: '2026-03-15', kind: 'e1rm', previousKg: 100 * (1 + 5 / 30) });
    expect(records[0].valueKg).toBeCloseTo(100 * (1 + 8 / 30));
  });

  it('keeps each exercise to its own best and gives a session with both gains one entry', () => {
    session('2026-03-01', [{ kg: 100, reps: 5 }]);
    session('2026-03-02', [{ kg: 150, reps: 5 }], { name: 'Squat' });
    session('2026-03-08', [{ kg: 110, reps: 5 }]);
    expect(summary()).toEqual([['2026-03-08', 'Bench press', 'weight', 110, 100]]);
  });

  it('ignores warmups, uncompleted sets, open sessions, bodyweight sets and sets over twelve reps for e1RM', () => {
    session('2026-03-01', [{ kg: 100, reps: 5 }]);
    session('2026-03-08', [{ kg: 200, warmup: true }, { kg: 200, done: false }]);
    session('2026-03-09', [{ kg: 200 }], { finished: false });
    session('2026-03-10', [{ kg: null, reps: 30 }, { kg: 0, reps: 30 }]);
    session('2026-03-11', [{ kg: 50, reps: 40 }]);
    expect(getRecords()).toEqual([]);
  });
});

describe('getYearReview', () => {
  it('lists the years with sessions, newest first, and is empty for a year without any', () => {
    session('2025-06-02', [{}]);
    session('2026-06-01', [{}]);
    expect(getYearReview(2024)).toMatchObject({ years: [2026, 2025], trainingDays: 0, workouts: 0, topMuscle: null });
  });

  it('adds up the year', () => {
    session('2025-12-31', [{ kg: 100, reps: 5 }]);
    session('2026-01-05', [{ kg: 100, reps: 5 }, { kg: 100, reps: 5 }, { warmup: true }]);
    session('2026-01-05', [{ kg: 50, reps: 10 }], { name: 'Squat' });
    session('2026-01-07', [{ kg: 60, reps: 5 }]);
    const review = getYearReview(2026);
    expect(review).toMatchObject({ year: 2026, trainingDays: 2, workouts: 3, workSets: 4, tonnageKg: 1000 + 500 + 300 });
    expect(getYearReview(2025)).toMatchObject({ trainingDays: 1, workouts: 1, workSets: 1, tonnageKg: 500 });
  });

  it('names the muscle with the most working sets as primary', () => {
    session('2026-01-05', [{}, {}, {}], { name: 'Squat' });
    session('2026-01-06', [{}]);
    const top = getYearReview(2026).topMuscle;
    expect(top).not.toBeNull();
    session('2026-01-07', [{}, {}, {}, {}, {}, {}, {}], { name: 'Bench press' });
    expect(getYearReview(2026).topMuscle).not.toBe(top);
  });

  it('measures the longest run of weeks with four training days among weeks starting in the year', () => {
    // The week of 2025-12-29 qualifies too but starts in 2025, so 2026's best run is the two weeks that follow it.
    for (const week of ['2025-12-29', '2026-01-05', '2026-01-12', '2026-02-02']) {
      for (let d = 0; d < 4; d++) {
        const date = new Date(`${week}T00:00:00Z`);
        date.setUTCDate(date.getUTCDate() + d);
        session(date.toISOString().slice(0, 10), [{}]);
      }
    }
    expect(getYearReview(2026).longestStreakWeeks).toBe(2);
    expect(getYearReview(2025).longestStreakWeeks).toBe(1);
  });

  it('reports each tracked lift with its best e1RM and the best before the year', () => {
    session('2025-05-05', [{ kg: 100, reps: 1 }], { name: 'Squat' });
    session('2026-05-04', [{ kg: 120, reps: 1 }], { name: 'Squat' });
    session('2026-05-05', [{ kg: 60, reps: 5 }]);
    const lifts = getYearReview(2026).bestLifts;
    expect(lifts.map((l) => l.name)).toEqual(['Squat', 'Bench press', 'Deadlift', 'Overhead press', 'Incline bench press']);
    expect(lifts[0]).toMatchObject({ e1rmKg: 120, previousYearKg: 100 });
    expect(lifts[1].e1rmKg).toBeCloseTo(70);
    expect(lifts[1].previousYearKg).toBeNull();
    expect(lifts[2]).toEqual({ name: 'Deadlift', e1rmKg: null, previousYearKg: null });
  });

  it('counts lift achievements and milestones unlocked during the year', () => {
    session('2025-03-03', [{ kg: 60, reps: 1 }]);
    session('2026-03-02', [{ kg: 100, reps: 1 }]);
    session('2026-03-03', [{ kg: 100, reps: 1 }], { name: 'Squat' });
    expect(getYearReview(2025).achievementsUnlocked).toBe(1);
    // Bench 100 kg, squat 60 and 100 kg.
    expect(getYearReview(2026).achievementsUnlocked).toBe(3);
  });
});
