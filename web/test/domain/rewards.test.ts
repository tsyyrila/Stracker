import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/db/types';
import {
  EXCLUSIVE_OUTFITS, REWARDS, isUnlocked, nextRewardLevel, resolveEquipped, rewardLevel, rewardsBetween, rewardsUpTo,
} from '../../src/domain/rewards';

const TABLE = [
  '1 title rookie', '3 outfit headband', '5 title regular', '8 finish bronze', '8 outfit wraps', '10 view heatmap',
  '10 title lifter', '12 quests quests', '12 outfit belt', '15 finish silver', '15 view records', '18 outfit sleeves',
  '20 view share', '20 program 531-bbb', '20 title iron', '25 finish gold', '25 outfit singlet', '25 view year',
  '30 theme terminal', '30 program texas-method', '30 title steel', '35 outfit chalk', '40 finish titanium',
  '45 theme amoled', '50 program smolov-jr', '50 title titan', '60 outfit goldbelt', '75 finish purple',
  '75 title legend', '90 outfit cape', '100 outfit crown', '100 theme gold', '100 title flying-squirrel',
];

describe('reward catalog', () => {
  it('matches the pinned table in level order', () => {
    expect(REWARDS.map((x) => `${x.level} ${x.kind} ${x.ref}`)).toEqual(TABLE);
    expect(new Set(REWARDS.map((x) => x.id)).size).toBe(REWARDS.length);
    expect(REWARDS.every((x) => x.name && x.description)).toBe(true);
    expect(REWARDS.find((x) => x.kind === 'outfit' && x.ref === 'wraps')?.id).toBe('outfit-wraps');
    expect(REWARDS.find((x) => x.kind === 'quests')?.id).toBe('quests');
  });

  it('lists rewards by level range', () => {
    expect(rewardsBetween(14, 15).map((x) => x.id)).toEqual(['finish-silver', 'view-records']);
    expect(rewardsBetween(15, 15)).toEqual([]);
    expect(rewardsUpTo(0)).toEqual([]);
    expect(rewardsUpTo(1).map((x) => x.id)).toEqual(['title-rookie']);
    expect(rewardsUpTo(100)).toHaveLength(REWARDS.length);
  });

  it('finds the next reward level', () => {
    expect(nextRewardLevel(0)?.level).toBe(1);
    expect(nextRewardLevel(8)).toMatchObject({ level: 10 });
    expect(nextRewardLevel(8)?.rewards.map((x) => x.id)).toEqual(['view-heatmap', 'title-lifter']);
    expect(nextRewardLevel(100)).toBeNull();
  });

  it('answers unlock questions', () => {
    expect(rewardLevel('finish', 'gold')).toBe(25);
    expect(rewardLevel('finish', 'nope')).toBe(Infinity);
    expect(isUnlocked(24, 'finish', 'gold')).toBe(false);
    expect(isUnlocked(25, 'finish', 'gold')).toBe(true);
    expect(isUnlocked(100, 'view', 'nope')).toBe(false);
  });
});

describe('resolveEquipped', () => {
  const base = { ...DEFAULT_SETTINGS };

  it('falls back above-level items', () => {
    const s = { ...base, title: 'titan' as const, outfits: ['headband' as const, 'crown' as const], finish: 'gold' as const, theme: 'terminal' as const };
    expect(resolveEquipped(s, 4)).toEqual({ title: 'rookie', outfits: ['headband'], finish: null, theme: 'default' });
    expect(resolveEquipped(s, 50)).toEqual({ title: 'titan', outfits: ['headband'], finish: 'gold', theme: 'terminal' });
    expect(resolveEquipped(s, 100).outfits).toEqual(['headband', 'crown']);
  });

  it('keeps only the later belt', () => {
    expect(EXCLUSIVE_OUTFITS).toEqual([['belt', 'goldbelt']]);
    expect(resolveEquipped({ ...base, outfits: ['belt', 'wraps', 'goldbelt'] }, 60).outfits).toEqual(['wraps', 'goldbelt']);
    expect(resolveEquipped({ ...base, outfits: ['goldbelt', 'belt'] }, 60).outfits).toEqual(['belt']);
  });

  it('defaults for a fresh user', () => {
    expect(resolveEquipped(base, 1)).toEqual({ title: 'rookie', outfits: [], finish: null, theme: 'default' });
  });
});
