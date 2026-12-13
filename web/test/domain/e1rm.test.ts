import { describe, expect, it } from 'vitest';
import { bestE1rm, e1rmFormulaOf, e1rmPoints, Epley, type E1rmSetInput } from '../../src/domain/e1rm';

const d1 = '2026-01-01';
const d2 = '2026-01-05';
const set = (
  sessionId: number, date: string, weightKg: number | null, reps: number | null, warmup = false, completed = true,
): E1rmSetInput => ({ sessionId, date, weightKg, reps, warmup, completed });

describe('e1rm', () => {
  it('epley', () => {
    expect(Epley.estimate(100, 1)).toBeCloseTo(100, 9);
    expect(Epley.estimate(100, 10)).toBeCloseTo(133.3333, 3);
    expect(e1rmFormulaOf('EPLEY')).toBe(Epley);
  });

  it('one point per session excluding warmups and high reps', () => {
    const sets = [
      set(1, d1, 100, 5),
      set(1, d1, 110, 3),
      set(1, d1, 200, 5, true),
      set(2, d2, 150, 15),
      set(2, d2, 90, 1),
      set(2, d2, 300, 1, false, false),
    ];
    const points = e1rmPoints(sets, Epley);
    expect(points).toHaveLength(2);
    expect(points[0].e1rmKg).toBeCloseTo(121, 9);
    expect(points[1].e1rmKg).toBeCloseTo(90, 9);
    expect(bestE1rm(sets, Epley)).toBeCloseTo(121, 9);
    expect(bestE1rm([], Epley)).toBeNull();
  });

  it('point reports the set that produced the best value', () => {
    const [point] = e1rmPoints([set(1, d1, 100, 5), set(1, d1, 110, 3), set(1, d1, 105, 1)], Epley);
    expect(point.weightKg).toBe(110);
    expect(point.reps).toBe(3);
  });

  it('orders by date then session', () => {
    const points = e1rmPoints([set(5, d2, 100, 1), set(9, d1, 100, 1), set(2, d2, 100, 1)], Epley);
    expect(points.map((p) => p.sessionId)).toEqual([9, 2, 5]);
  });
});
