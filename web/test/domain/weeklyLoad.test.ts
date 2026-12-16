import { describe, expect, it } from 'vitest';
import { exerciseWeekly } from '../../src/domain/exerciseWeekly';
import { perGroup, plannedSets, weeklyLoad, weekStartOf, type LoadSetInput, type MuscleTarget } from '../../src/domain/weeklyLoad';

const muscles = new Map<number, MuscleTarget[]>([
  [1, [{ muscleId: 10, primary: true }, { muscleId: 20, primary: false }]],
  [2, [{ muscleId: 20, primary: true }]],
]);

const load = (date: string, exerciseId: number, weightKg: number | null, reps: number | null, warmup = false): LoadSetInput =>
  ({ date, exerciseId, weightKg, reps, warmup });

describe('weeklyLoad', () => {
  it('weighted sets and volume', () => {
    const weeks = weeklyLoad(
      [load('2026-12-07', 1, 100, 5), load('2026-12-07', 1, 50, 5, true), load('2026-12-09', 2, 20, 10), load('2026-12-14', 2, 20, 10)],
      muscles,
      'MONDAY',
    );
    expect(weeks).toHaveLength(2);
    const w = weeks[0].muscles;
    expect(w.get(10)!.weightedSets).toBeCloseTo(1, 9);
    expect(w.get(10)!.volumeKg).toBeCloseTo(500, 9);
    expect(w.get(20)!.weightedSets).toBeCloseTo(1.5, 9);
    expect(w.get(20)!.volumeKg).toBeCloseTo(450, 9);
  });

  it('week start day', () => {
    const sat = '2026-12-12';
    expect(weekStartOf(sat, 'MONDAY')).toBe('2026-12-07');
    expect(weekStartOf(sat, 'SUNDAY')).toBe('2026-12-06');
    expect(weekStartOf(sat, 'SATURDAY')).toBe(sat);
  });

  it('planned sets', () => {
    const planned = plannedSets([{ exerciseId: 1, setCount: 3 }, { exerciseId: 2, setCount: 2 }], muscles);
    expect(planned.get(10)).toBeCloseTo(3, 9);
    expect(planned.get(20)).toBeCloseTo(3.5, 9);
  });
});

describe('exerciseWeekly', () => {
  const set = (date: string, kg: number | null, reps: number, warmup = false, completed = true): LoadSetInput =>
    ({ date, exerciseId: 1, weightKg: kg, reps, warmup, completed });

  it('weeks split on the configured start day', () => {
    const sets = [set('2026-12-06', 100, 5), set('2026-12-07', 110, 3)];
    const monday = exerciseWeekly(sets, 'MONDAY', '2026-12-06', '2026-12-07');
    expect(monday.map((w) => w.weekStart)).toEqual(['2026-11-30', '2026-12-07']);
    expect(monday.map((w) => w.sets)).toEqual([1, 1]);

    const sunday = exerciseWeekly(sets, 'SUNDAY', '2026-12-06', '2026-12-07');
    expect(sunday).toHaveLength(1);
    expect(sunday[0].weekStart).toBe('2026-12-06');
    expect(sunday[0].sets).toBe(2);
    expect(sunday[0].volumeKg).toBeCloseTo(830, 9);
    expect(sunday[0].topWeightKg).toBeCloseTo(110, 9);
  });

  it('warmups and uncompleted sets are excluded', () => {
    const d = '2026-12-08';
    const week = exerciseWeekly(
      [set(d, 60, 5, true), set(d, 200, 1, false, false), set(d, 100, 5), set(d, 100, 4)],
      'MONDAY', d, d,
    )[0];
    expect(week.sets).toBe(2);
    expect(week.volumeKg).toBeCloseTo(900, 9);
    expect(week.topWeightKg).toBeCloseTo(100, 9);
  });

  it('empty weeks are zero with no top weight', () => {
    const weeks = exerciseWeekly(
      [set('2026-11-23', 100, 5), set('2026-12-09', 105, 5), set('2026-12-09', 60, 10, true)],
      'MONDAY', '2026-11-23', '2026-12-12',
    );
    expect(weeks).toHaveLength(3);
    expect(weeks[1].weekStart).toBe('2026-11-30');
    expect(weeks[1].sets).toBe(0);
    expect(weeks[1].volumeKg).toBe(0);
    expect(weeks[1].topWeightKg).toBeNull();
    expect(weeks[2].sets).toBe(1);
  });

  it('sets outside the range are ignored', () => {
    const weeks = exerciseWeekly([set('2026-10-01', 150, 5), set('2026-12-08', 100, 5)], 'MONDAY', '2026-12-01', '2026-12-12');
    expect(weeks).toHaveLength(2);
    expect(weeks.reduce((s, w) => s + w.sets, 0)).toBe(1);
    expect(Math.max(...weeks.flatMap((w) => (w.topWeightKg === null ? [] : [w.topWeightKg])))).toBe(100);
  });

  it('a set without weight counts but has no top weight', () => {
    const d = '2026-12-08';
    const week = exerciseWeekly([set(d, null, 8)], 'MONDAY', d, d)[0];
    expect(week.sets).toBe(1);
    expect(week.volumeKg).toBe(0);
    expect(week.topWeightKg).toBeNull();
  });

  it('reversed range is empty', () => {
    expect(exerciseWeekly([], 'MONDAY', '2026-12-12', '2026-12-01')).toEqual([]);
  });
});

describe('perGroup', () => {
  // Muscles 10 and 20 in group A, 30 in group B; 40 in no group.
  const groupOf = new Map([[10, 'A'], [20, 'A'], [30, 'B']]);
  const targets = new Map<number, MuscleTarget[]>([
    [1, [{ muscleId: 10, primary: true }, { muscleId: 20, primary: false }, { muscleId: 30, primary: false }]],
    [2, [{ muscleId: 20, primary: false }, { muscleId: 40, primary: true }]],
  ]);

  it('counts a set once per group at its highest factor there', () => {
    const groups = perGroup([load('2026-12-07', 1, 100, 5), load('2026-12-07', 2, 20, 10)], targets, groupOf);
    expect(groups.get('A')).toEqual({ weightedSets: 1.5, volumeKg: 500 + 100 });
    expect(groups.get('B')).toEqual({ weightedSets: 0.5, volumeKg: 250 });
    expect(groups.size).toBe(2);
  });

  it('leaves out warmups', () => {
    expect(perGroup([load('2026-12-07', 1, 100, 5, true)], targets, groupOf).size).toBe(0);
  });
});
