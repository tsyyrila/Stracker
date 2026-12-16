import { describe, expect, it } from 'vitest';
import {
  FREEZE_EVERY_WEEKS, MAX_FREEZES, MAX_LEVEL, computeProgress, levelForXp, multiplierFor, sessionAward, sessionBaseXp,
  workoutXpBeforeWeeks, xpForLevel, type SessionXpInput,
} from '../../src/domain/progress';

// 2026-01-05 is a Monday.
const MON = '2026-01-05';
const day = (week: number, weekday: number) => {
  const d = new Date(Date.UTC(2026, 0, 5 + week * 7 + weekday));
  return d.toISOString().slice(0, 10);
};

let nextId = 1;
const s = (localDate: string, workSets = 10): SessionXpInput => ({ id: nextId++, localDate, workSets });
const qualifiedWeek = (week: number) => [0, 1, 2, 3].map((d) => s(day(week, d)));

describe('xp and levels', () => {
  it('pays 50 plus 5 per working set, capped at 20 sets', () => {
    expect(sessionBaseXp(1)).toBe(55);
    expect(sessionBaseXp(10)).toBe(100);
    expect(sessionBaseXp(20)).toBe(150);
    expect(sessionBaseXp(60)).toBe(150);
    expect(sessionBaseXp(0)).toBe(0);
  });

  it('inverts the level curve at every boundary and caps at 100', () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      expect(levelForXp(xpForLevel(level))).toBe(level);
      if (level > 1) expect(levelForXp(xpForLevel(level) - 1)).toBe(level - 1);
    }
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(100)).toBe(441_045);
    expect(levelForXp(10_000_000)).toBe(MAX_LEVEL);
  });

  it('reaches level 2 with the smallest workout', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(sessionBaseXp(1))).toBe(2);
  });

  it('caps the multiplier at 2.0 after 10 weeks', () => {
    expect(multiplierFor(0)).toBe(1);
    expect(multiplierFor(6)).toBeCloseTo(1.6);
    expect(multiplierFor(10)).toBeCloseTo(2);
    expect(multiplierFor(25)).toBeCloseTo(2);
  });

  it('reports the bounds of the current level', () => {
    const p = computeProgress([s(MON, 20)], MON);
    expect(p.nextLevelXp).toBe(xpForLevel(p.level + 1));
    expect(p.levelStartXp).toBe(xpForLevel(p.level));
  });

  it('reports the next level as null at level 100', () => {
    // 400 qualified weeks of 20-set workouts, most at the x2.0 cap, pass 441 045 XP.
    const sessions = Array.from({ length: 400 }, (_, w) => qualifiedWeek(w).map((x) => ({ ...x, workSets: 20 }))).flat();
    const p = computeProgress(sessions, day(400, 0));
    expect(p.level).toBe(MAX_LEVEL);
    expect(p.nextLevelXp).toBeNull();
  });
});

describe('training days and streaks', () => {
  it('counts two sessions on one day as one day', () => {
    const p = computeProgress([s(MON), s(MON), s(day(0, 1))], day(0, 2));
    expect(p.weekDays).toBe(2);
  });

  it('ignores a session without working sets: no xp, not a training day', () => {
    const empty = s(MON, 0);
    const p = computeProgress([empty], MON);
    expect(p.totalXp).toBe(0);
    expect(p.weekDays).toBe(0);
    expect(sessionAward([empty], empty.id)).toEqual({ xp: 0, multiplier: 1 });
  });

  it('counts qualified weeks in a row', () => {
    const p = computeProgress([...qualifiedWeek(0), ...qualifiedWeek(1), ...qualifiedWeek(2)], day(3, 0));
    expect(p.streakWeeks).toBe(3);
    expect(p.multiplier).toBeCloseTo(1.3);
    expect(p.weekDays).toBe(0);
  });

  it('resets after a week with only 3 days', () => {
    const three = [0, 1, 2].map((d) => s(day(1, d)));
    const p = computeProgress([...qualifiedWeek(0), ...three, ...qualifiedWeek(2)], day(3, 0));
    expect(p.streakWeeks).toBe(1);
  });

  it('resets after an empty week', () => {
    const p = computeProgress([...qualifiedWeek(0), ...qualifiedWeek(2)], day(3, 0));
    expect(p.streakWeeks).toBe(1);
  });

  it('resets when the last finished week fell short', () => {
    const p = computeProgress([...qualifiedWeek(0), s(day(1, 0))], day(2, 0));
    expect(p.streakWeeks).toBe(0);
    expect(p.multiplier).toBe(1);
  });

  it('adds the running week only once it has 4 days, and never breaks the streak', () => {
    const past = [...qualifiedWeek(0), ...qualifiedWeek(1)];
    const running = (n: number) => [0, 1, 2, 3].slice(0, n).map((d) => s(day(2, d)));
    expect(computeProgress([...past, ...running(0)], day(2, 0)).streakWeeks).toBe(2);
    expect(computeProgress([...past, ...running(3)], day(2, 3)).streakWeeks).toBe(2);
    const four = computeProgress([...past, ...running(4)], day(2, 3));
    expect(four.streakWeeks).toBe(3);
    expect(four.weekDays).toBe(4);
    expect(four.multiplier).toBeCloseTo(1.2);
  });

  it('uses the multiplier of the streak into the week for every workout in it', () => {
    const w0 = qualifiedWeek(0);
    const w1 = qualifiedWeek(1);
    const sessions = [...w0, ...w1];
    expect(sessionAward(sessions, w0[3].id)).toEqual({ xp: 100, multiplier: 1 });
    expect(sessionAward(sessions, w1[0].id)).toEqual({ xp: 110, multiplier: 1.1 });
    expect(sessionAward(sessions, w1[3].id)).toEqual({ xp: 110, multiplier: 1.1 });
    expect(computeProgress(sessions, day(1, 3)).totalXp).toBe(4 * 100 + 4 * 110);
  });

  it('caps the multiplier at 2.0 in a long streak', () => {
    const sessions = Array.from({ length: 12 }, (_, w) => qualifiedWeek(w)).flat();
    const last = sessions[sessions.length - 1];
    expect(sessionAward(sessions, last.id)).toEqual({ xp: 200, multiplier: 2 });
    expect(computeProgress(sessions, day(12, 0)).streakWeeks).toBe(12);
  });

  it('rounds xp per session so the total is the sum of the awards', () => {
    const w0 = qualifiedWeek(0).map((x) => ({ ...x, workSets: 3 }));
    const w1 = qualifiedWeek(1).map((x) => ({ ...x, workSets: 3 }));
    const sessions = [...w0, ...w1];
    const sum = sessions.reduce((t, x) => t + sessionAward(sessions, x.id)!.xp, 0);
    expect(computeProgress(sessions, day(1, 3)).totalXp).toBe(sum);
  });

  it('has no progress without sessions and returns no award for an unknown id', () => {
    expect(computeProgress([], MON)).toMatchObject({ totalXp: 0, level: 1, streakWeeks: 0, multiplier: 1, weekDays: 0 });
    expect(sessionAward([], 1)).toBeNull();
  });
});

describe('streak freezes', () => {
  const weeks = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => qualifiedWeek(from + i)).flat();
  const short = (week: number) => [0, 1, 2].map((d) => s(day(week, d)));

  it('earns one after 8 qualified weeks', () => {
    expect(FREEZE_EVERY_WEEKS).toBe(8);
    expect(computeProgress(weeks(0, 7), day(7, 0)).freezes).toBe(0);
    const p = computeProgress(weeks(0, 8), day(8, 0));
    expect(p.freezes).toBe(1);
    expect(p.streakWeeks).toBe(8);
  });

  it('banks at most 2', () => {
    expect(MAX_FREEZES).toBe(2);
    expect(computeProgress(weeks(0, 16), day(16, 0)).freezes).toBe(2);
    expect(computeProgress(weeks(0, 32), day(32, 0)).freezes).toBe(2);
  });

  it('spends one on a short week and leaves the streak as it was', () => {
    const sessions = [...weeks(0, 8), ...short(8)];
    const p = computeProgress(sessions, day(9, 0));
    expect(p.freezes).toBe(0);
    expect(p.streakWeeks).toBe(8);
    expect(computeProgress([...sessions, ...qualifiedWeek(9)], day(10, 0)).streakWeeks).toBe(9);
  });

  it('keeps the multiplier of the streak through a frozen week', () => {
    const next = s(day(9, 0));
    const sessions = [...weeks(0, 8), ...short(8), next];
    expect(sessionAward(sessions, next.id)).toEqual({ xp: 180, multiplier: 1.8 });
  });

  it('spends one on an empty week, then resets when the freezes run out', () => {
    const base = weeks(0, 16);
    const oneEmpty = computeProgress([...base, ...qualifiedWeek(17)], day(18, 0));
    expect(oneEmpty).toMatchObject({ streakWeeks: 17, freezes: 1 });
    const threeEmpty = computeProgress([...base, ...qualifiedWeek(19)], day(20, 0));
    expect(threeEmpty).toMatchObject({ streakWeeks: 1, freezes: 0 });
  });

  it('never spends one on the running week', () => {
    const sessions = weeks(0, 8);
    expect(computeProgress(sessions, day(8, 3))).toMatchObject({ freezes: 1, streakWeeks: 8 });
    expect(computeProgress([...sessions, ...short(8)], day(8, 6))).toMatchObject({ freezes: 1, streakWeeks: 8 });
    expect(computeProgress(sessions, day(9, 0))).toMatchObject({ freezes: 0, streakWeeks: 8 });
  });

  it('restarts the count towards the next freeze when the streak breaks', () => {
    const sessions = [...weeks(0, 7), ...weeks(8, 15)];
    expect(computeProgress(sessions, day(15, 0))).toMatchObject({ freezes: 0, streakWeeks: 7 });
    expect(computeProgress([...sessions, ...qualifiedWeek(15)], day(16, 0)).freezes).toBe(1);
  });

  it('has none without sessions', () => {
    expect(computeProgress([], MON).freezes).toBe(0);
  });
});

describe('workout xp before each week', () => {
  it('sums the earlier weeks only, achievement and quest xp left out', () => {
    const before = workoutXpBeforeWeeks([...qualifiedWeek(0), ...qualifiedWeek(1)], day(2, 0));
    expect([...before]).toEqual([[day(0, 0), 0], [day(1, 0), 400], [day(2, 0), 840]]);
  });

  it('is empty without sessions', () => {
    expect(workoutXpBeforeWeeks([], MON).size).toBe(0);
  });
});

describe('sick days', () => {
  const sick = (week: number, ...weekdays: number[]) => weekdays.map((d) => day(week, d));

  it('keep the streak when sick days make up the four days, but do not add to it', () => {
    const sessions = [...qualifiedWeek(0), ...qualifiedWeek(1), s(day(2, 0)), s(day(2, 1))];
    expect(computeProgress(sessions, day(3, 0)).streakWeeks).toBe(0);
    const p = computeProgress(sessions, day(3, 0), 0, sick(2, 4, 5));
    expect(p.streakWeeks).toBe(2);
    expect(p.multiplier).toBeCloseTo(1.2);
  });

  it('hold the streak through a week of four sick days', () => {
    const sessions = [...qualifiedWeek(0), ...qualifiedWeek(2)];
    expect(computeProgress(sessions, day(3, 0), 0, sick(1, 0, 1, 2, 3)).streakWeeks).toBe(2);
  });

  it('do not hold a week that is still short with them', () => {
    const sessions = [...qualifiedWeek(0), s(day(1, 0))];
    expect(computeProgress(sessions, day(2, 0), 0, sick(1, 1, 2)).streakWeeks).toBe(0);
  });

  it('count once on a day that also has training, and never spend a freeze', () => {
    const weeks8 = Array.from({ length: 8 }, (_, w) => qualifiedWeek(w)).flat();
    const short = [s(day(8, 0)), s(day(8, 1)), s(day(8, 2))];
    expect(computeProgress([...weeks8, ...short], day(9, 0), 0, sick(8, 0)).freezes).toBe(0);
    const p = computeProgress([...weeks8, ...short], day(9, 0), 0, sick(8, 3));
    expect(p).toMatchObject({ streakWeeks: 8, freezes: 1 });
  });

  it('do not lengthen the running week, and are reported for it', () => {
    const sessions = [...qualifiedWeek(0), s(day(1, 0)), s(day(1, 1))];
    const p = computeProgress(sessions, day(1, 4), 0, sick(1, 2, 3));
    expect(p).toMatchObject({ streakWeeks: 1, weekDays: 2, weekSickDays: 2 });
  });

  it('are reported without any sessions', () => {
    expect(computeProgress([], MON, 0, [MON]).weekSickDays).toBe(1);
  });
});
