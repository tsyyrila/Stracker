import { describe, expect, it } from 'vitest';
import {
  achievementXp, evaluateAchievements, newlyUnlocked, plateTargetKg, unlockedXp, type LiftSession,
} from '../../src/domain/achievements';

const s = (lift: LiftSession['lift'], sessionId: number, localDate: string, weightKg: number): LiftSession =>
  ({ lift, sessionId, localDate, weightKg });

describe('targets and xp', () => {
  it('puts 1 to 5 plates a side on a 20 kg bar', () => {
    expect([1, 2, 3, 4, 5].map(plateTargetKg)).toEqual([60, 100, 140, 180, 220]);
  });

  it('pays 100 xp per month of training, deadlift sooner and bench much later', () => {
    expect([1, 2, 3, 4, 5].map((p) => achievementXp('deadlift', p))).toEqual([75, 900, 2700, 6300, 7200]);
    expect([1, 2, 3, 4, 5].map((p) => achievementXp('squat', p))).toEqual([125, 1500, 4500, 10500, 12000]);
    expect([1, 2, 3, 4, 5].map((p) => achievementXp('bench', p))).toEqual([250, 3000, 9000, 21000, 24000]);
  });
});

describe('evaluateAchievements', () => {
  it('lists the three lifts with five locked tiers when there is no history', () => {
    const lifts = evaluateAchievements([]);
    expect(lifts.map((l) => l.lift)).toEqual(['squat', 'bench', 'deadlift']);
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

  it('leaves out a weight a later session had already reached', () => {
    const sessions = [s('bench', 1, '2025-01-01', 100), s('bench', 2, '2025-02-01', 60)];
    expect(newlyUnlocked(sessions, 1).map((a) => a.weightKg)).toEqual([100]);
  });
});
