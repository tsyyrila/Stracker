import { describe, expect, it } from 'vitest';
import {
  achievementXp, evaluateAchievements, LIFTS, newlyUnlocked, platesPerSide, unlockedXp, type LiftSession,
} from '../../src/domain/achievements';

const s = (lift: LiftSession['lift'], sessionId: number, localDate: string, weightKg: number): LiftSession =>
  ({ lift, sessionId, localDate, weightKg });

const ranks = [1, 2, 3, 4, 5];

describe('targets and xp', () => {
  it('has five targets for each of the five lifts', () => {
    const targets = (lift: string) => LIFTS.find((l) => l.lift === lift)!.targets.map((t) => t.kg);
    expect(LIFTS.map((l) => l.lift)).toEqual(['squat', 'bench', 'deadlift', 'ohp', 'incline']);
    expect(targets('squat')).toEqual([60, 100, 140, 180, 220]);
    expect(targets('ohp')).toEqual([40, 60, 80, 100, 120]);
    expect(targets('incline')).toEqual([60, 100, 120, 140, 180]);
  });

  it('pays 100 xp per month of training', () => {
    expect(ranks.map((r) => achievementXp('deadlift', r))).toEqual([75, 900, 2700, 6300, 7200]);
    expect(ranks.map((r) => achievementXp('squat', r))).toEqual([125, 1500, 4500, 10500, 12000]);
    expect(ranks.map((r) => achievementXp('bench', r))).toEqual([250, 3000, 9000, 21000, 24000]);
    expect(ranks.map((r) => achievementXp('ohp', r))).toEqual([200, 2400, 7200, 15000, 22000]);
    expect(ranks.map((r) => achievementXp('incline', r))).toEqual([600, 6000, 11000, 17000, 25000]);
  });
});

describe('platesPerSide', () => {
  it('loads the heaviest plates first on a 20 kg bar', () => {
    expect(platesPerSide(40)).toEqual([10]);
    expect(platesPerSide(120)).toEqual([20, 20, 10]);
    expect(platesPerSide(180)).toEqual([20, 20, 20, 20]);
    expect(platesPerSide(220)).toEqual([20, 20, 20, 20, 20]);
    expect(platesPerSide(20)).toEqual([]);
  });

  it('breaks the rest into 10, 5 and 2.5 kg plates', () => {
    expect(platesPerSide(95)).toEqual([20, 10, 5, 2.5]);
  });
});

describe('evaluateAchievements', () => {
  it('lists the five lifts with five locked tiers when there is no history', () => {
    const lifts = evaluateAchievements([]);
    expect(lifts.map((l) => l.lift)).toEqual(['squat', 'bench', 'deadlift', 'ohp', 'incline']);
    expect(lifts.every((l) => l.bestKg === null && l.achievements.every((a) => a.unlockedOn === null))).toBe(true);
    expect(lifts[0].achievements.map((a) => a.tier)).toEqual(['bronze', 'silver', 'gold', 'titanium', 'purple']);
  });

  it('unlocks every tier at the first session that reached it', () => {
    const lifts = evaluateAchievements([
      s('squat', 1, '2025-01-01', 70),
      s('squat', 2, '2025-03-01', 145),
      s('squat', 3, '2025-04-01', 150),
    ]);
    const squat = lifts[0];
    expect(squat.bestKg).toBe(150);
    expect(squat.achievements.map((a) => a.unlockedBy)).toEqual([1, 2, 2, null, null]);
    expect(squat.achievements[1].unlockedOn).toBe('2025-03-01');
    expect(unlockedXp(lifts)).toBe(125 + 1500 + 4500);
  });

  it('unlocks the overhead press and incline targets on their own scales', () => {
    const lifts = evaluateAchievements([s('ohp', 1, '2025-01-01', 85), s('incline', 2, '2025-01-02', 120)]);
    const [ohp, incline] = [lifts[3], lifts[4]];
    expect(ohp.achievements.map((a) => a.unlockedBy)).toEqual([1, 1, 1, null, null]);
    expect(incline.achievements.map((a) => a.unlockedBy)).toEqual([2, 2, 2, null, null]);
    expect(unlockedXp(lifts)).toBe(200 + 2400 + 7200 + 600 + 6000 + 11000);
  });

  it('counts a weight a hair under the target from a unit conversion', () => {
    expect(evaluateAchievements([s('bench', 1, '2025-01-01', 99.9999999)])[1].achievements[1].unlockedBy).toBe(1);
    expect(evaluateAchievements([s('bench', 1, '2025-01-01', 97.5)])[1].achievements[1].unlockedBy).toBeNull();
  });
});

describe('newlyUnlocked', () => {
  it('returns what the session unlocked, lowest first', () => {
    const sessions = [s('deadlift', 1, '2025-01-01', 70), s('deadlift', 2, '2025-02-01', 145)];
    expect(newlyUnlocked(sessions, 2).map((a) => a.weightKg)).toEqual([100, 140]);
  });

  it('keys each lift apart, so one lift\'s unlock never hides another\'s', () => {
    const sessions = [s('ohp', 1, '2025-01-01', 60), s('incline', 2, '2025-01-02', 60)];
    expect(newlyUnlocked(sessions, 2).map((a) => [a.lift, a.weightKg])).toEqual([['incline', 60]]);
    expect(newlyUnlocked(sessions, 1).map((a) => [a.lift, a.weightKg])).toEqual([['ohp', 40], ['ohp', 60]]);
  });

  it('leaves out a weight a later session had already reached', () => {
    const sessions = [s('bench', 1, '2025-01-01', 100), s('bench', 2, '2025-02-01', 60)];
    expect(newlyUnlocked(sessions, 1).map((a) => a.weightKg)).toEqual([100]);
  });
});
