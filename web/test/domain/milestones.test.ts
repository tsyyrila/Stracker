import { describe, expect, it } from 'vitest';
import {
  evaluateMilestones, MILESTONE_TRACKS, newlyUnlockedMilestones, unlockedMilestoneXp, type MilestoneSession,
} from '../../src/domain/milestones';

const session = (id: number, workSets = 10, tonnageKg = 1000, localDate = `2026-01-${String(id % 28 + 1).padStart(2, '0')}`) =>
  ({ id, localDate, workSets, tonnageKg });
const many = (n: number, make: (id: number) => MilestoneSession = (id) => session(id)) =>
  Array.from({ length: n }, (_, i) => make(i + 1));
const row = (sessions: MilestoneSession[], id: string) => evaluateMilestones(sessions).find((r) => r.id === id)!;

describe('evaluateMilestones', () => {
  it('lists three kinds with five tiers from bronze to purple', () => {
    const rows = evaluateMilestones([]);
    expect(rows.map((r) => r.id)).toEqual(['workouts', 'sets', 'tonnage']);
    expect(rows[0].milestones.map((m) => m.tier)).toEqual(['bronze', 'silver', 'gold', 'titanium', 'purple']);
    expect(rows.map((r) => r.milestones.map((m) => m.target))).toEqual([
      [50, 100, 250, 500, 1000], [1000, 5000, 10000, 25000, 50000], [100, 1000, 5000, 10000, 20000],
    ]);
    expect(rows.every((r) => r.value === 0 && r.milestones.every((m) => m.unlockedOn === null))).toBe(true);
  });

  it('pays one hundred XP for each month of training', () => {
    const xp = (id: string) => row([], id).milestones.map((m) => m.xp);
    expect(xp('workouts')).toEqual([300, 600, 1500, 3000, 6000]);
    expect(xp('sets')).toEqual([400, 1800, 3600, 9000, 18000]);
    expect(xp('tonnage')).toEqual([100, 800, 4000, 7800, 15600]);
  });

  it('labels the targets with grouped digits', () => {
    expect(row([], 'workouts').milestones.map((m) => m.label)).toEqual([
      '50 workouts', '100 workouts', '250 workouts', '500 workouts', '1 000 workouts',
    ]);
    expect(row([], 'sets').milestones[4].label).toBe('50 000 sets');
    expect(row([], 'tonnage').milestones[1].label).toBe('1 000 t');
  });

  it('unlocks a workout tier at the session that reaches the target', () => {
    const sessions = many(60);
    const [bronze, silver] = row(sessions, 'workouts').milestones;
    expect(bronze).toMatchObject({ unlockedBy: 50, unlockedOn: sessions[49].localDate });
    expect(silver.unlockedOn).toBeNull();
    expect(row(sessions, 'workouts').value).toBe(60);
    expect(row(many(49), 'workouts').milestones[0].unlockedOn).toBeNull();
  });

  it('counts only sessions with a working set', () => {
    const sessions = [...many(49), session(50, 0), session(51, 0)];
    expect(row(sessions, 'workouts').value).toBe(49);
    expect(row(sessions, 'workouts').milestones[0].unlockedOn).toBeNull();
  });

  it('adds up working sets', () => {
    const sessions = many(100, (id) => session(id, 10));
    const bronze = row(sessions, 'sets').milestones[0];
    expect(bronze.unlockedBy).toBe(100);
    expect(row(sessions, 'sets').value).toBe(1000);
  });

  it('adds up tonnage in tonnes and unlocks at exactly the target', () => {
    const sessions = [session(1, 5, 60_000), session(2, 5, 39_999), session(3, 5, 1)];
    const tonnage = row(sessions, 'tonnage');
    expect(tonnage.value).toBe(100);
    expect(tonnage.milestones[0]).toMatchObject({ unlockedBy: 3 });
    expect(row(sessions.slice(0, 2), 'tonnage').milestones[0].unlockedOn).toBeNull();
  });

  it('can unlock several tiers at one session', () => {
    const tonnage = row([session(1, 5, 5_000_000)], 'tonnage');
    expect(tonnage.milestones.filter((m) => m.unlockedBy === 1).map((m) => m.rank)).toEqual([1, 2, 3]);
  });
});

describe('unlockedMilestoneXp', () => {
  it('sums the XP of unlocked tiers only', () => {
    expect(unlockedMilestoneXp(evaluateMilestones([]))).toBe(0);
    expect(unlockedMilestoneXp(evaluateMilestones(many(100)))).toBe(300 + 600 + 400 + 100);
    expect(MILESTONE_TRACKS).toHaveLength(3);
  });
});

describe('newlyUnlockedMilestones', () => {
  it('returns what the session unlocked and nothing before it', () => {
    const sessions = many(51);
    expect(newlyUnlockedMilestones(sessions.slice(0, 50), 50).map((m) => `${m.id}-${m.rank}`)).toEqual(['workouts-1']);
    expect(newlyUnlockedMilestones(sessions, 51)).toEqual([]);
    expect(newlyUnlockedMilestones(sessions.slice(0, 49), 49)).toEqual([]);
  });

  it('counts a backdated session that pushes the total over a target', () => {
    const ordered = [session(100, 10, 1000, '2025-12-01'), ...many(49)];
    expect(newlyUnlockedMilestones(ordered, 100).map((m) => `${m.id}-${m.rank}`)).toEqual(['workouts-1']);
  });

  it('is empty for a session that adds no working set', () => {
    expect(newlyUnlockedMilestones([...many(49), session(50, 0)], 50)).toEqual([]);
  });
});
