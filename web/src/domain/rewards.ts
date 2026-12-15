import type { Settings } from '../db/types';

export type RewardKind = 'title' | 'outfit' | 'finish' | 'theme' | 'view' | 'quests' | 'program';
export type TitleId = 'rookie' | 'regular' | 'lifter' | 'iron' | 'steel' | 'titan' | 'legend' | 'flying-squirrel';
export type OutfitId = 'headband' | 'wraps' | 'belt' | 'sleeves' | 'singlet' | 'chalk' | 'goldbelt' | 'cape' | 'crown';
export type FinishId = 'bronze' | 'silver' | 'gold' | 'titanium' | 'purple';
export type ThemeId = 'default' | 'terminal' | 'amoled' | 'gold';
export type ViewId = 'heatmap' | 'records' | 'share' | 'year';

export interface Reward { id: string; level: number; kind: RewardKind; ref: string; name: string; description: string }

export const TITLE_IDS: readonly TitleId[] = ['rookie', 'regular', 'lifter', 'iron', 'steel', 'titan', 'legend', 'flying-squirrel'];
export const OUTFIT_IDS: readonly OutfitId[] = ['headband', 'wraps', 'belt', 'sleeves', 'singlet', 'chalk', 'goldbelt', 'cape', 'crown'];
export const FINISH_IDS: readonly FinishId[] = ['bronze', 'silver', 'gold', 'titanium', 'purple'];
export const THEME_IDS: readonly ThemeId[] = ['default', 'terminal', 'amoled', 'gold'];

const r = (level: number, kind: RewardKind, ref: string, name: string, description: string): Reward => ({
  id: kind === 'quests' ? 'quests' : `${kind}-${ref}`, level, kind, ref, name, description,
});

export const REWARDS: readonly Reward[] = [
  r(1, 'title', 'rookie', 'Rookie', 'The title everyone starts with.'),
  r(3, 'outfit', 'headband', 'Headband', 'A red headband for the squirrel.'),
  r(5, 'title', 'regular', 'Regular', 'A title for those who keep showing up.'),
  r(8, 'finish', 'bronze', 'Bronze finish', 'A bronze sheen on the level bar, goal segments and buttons.'),
  r(8, 'outfit', 'wraps', 'Wrist wraps', 'White wraps on the squirrel\'s wrists.'),
  r(10, 'view', 'heatmap', 'Training calendar', 'A year of training days at a glance.'),
  r(10, 'title', 'lifter', 'Lifter', 'A title for a proper lifter.'),
  r(12, 'quests', 'quests', 'Weekly quests', 'Three weekly goals that earn bonus XP. Opens at level 12 from workout XP alone.'),
  r(12, 'outfit', 'belt', 'Lifting belt', 'A brown lifting belt with a gold buckle.'),
  r(15, 'finish', 'silver', 'Silver finish', 'A silver sheen on the level bar, goal segments and buttons.'),
  r(15, 'view', 'records', 'Record timeline', 'Every time you beat your own best.'),
  r(18, 'outfit', 'sleeves', 'Knee sleeves', 'Dark knee sleeves for the squirrel.'),
  r(20, 'view', 'share', 'Share card', 'A picture of your level and lifts to share.'),
  r(20, 'program', '531-bbb', '5/3/1 Boring But Big', 'Wendler\'s 5/3/1 with 5x10 supplemental volume.'),
  r(20, 'title', 'iron', 'Iron', 'A title forged in the iron.'),
  r(25, 'finish', 'gold', 'Gold finish', 'A gold sheen on the level bar, goal segments and buttons.'),
  r(25, 'outfit', 'singlet', 'Singlet', 'A blue competition singlet.'),
  r(25, 'view', 'year', 'Year in review', 'Your training year in numbers.'),
  r(30, 'theme', 'terminal', 'Terminal theme', 'Green on near-black, like an old terminal.'),
  r(30, 'program', 'texas-method', 'Texas Method', 'Weekly volume, recovery and intensity days.'),
  r(30, 'title', 'steel', 'Steel', 'A title for steady strength.'),
  r(35, 'outfit', 'chalk', 'Chalk', 'Chalk on the hands and a puff of dust.'),
  r(40, 'finish', 'titanium', 'Titanium finish', 'A titanium sheen on the level bar, goal segments and buttons.'),
  r(45, 'theme', 'amoled', 'AMOLED black', 'Pure black surfaces for OLED screens.'),
  r(50, 'program', 'smolov-jr', 'Smolov Jr.', 'Three weeks of high-frequency squatting.'),
  r(50, 'title', 'titan', 'Titan', 'A title for the very strong.'),
  r(60, 'outfit', 'goldbelt', 'Gold belt', 'A gold champion\'s belt, replacing the lifting belt.'),
  r(75, 'finish', 'purple', 'Purple finish', 'A purple sheen on the level bar, goal segments and buttons.'),
  r(75, 'title', 'legend', 'Legend', 'A title that gets talked about.'),
  r(90, 'outfit', 'cape', 'Cape', 'A red cape flowing behind the squirrel.'),
  r(100, 'outfit', 'crown', 'Crown', 'A gold crown between the ears.'),
  r(100, 'theme', 'gold', 'Gold on black', 'Black surfaces with a gold accent.'),
  r(100, 'title', 'flying-squirrel', 'Flying Squirrel', 'The final title.'),
];

export function rewardsUpTo(level: number): Reward[] {
  return REWARDS.filter((x) => x.level <= level);
}

export function rewardsBetween(fromExclusive: number, toInclusive: number): Reward[] {
  return REWARDS.filter((x) => x.level > fromExclusive && x.level <= toInclusive);
}

export function nextRewardLevel(level: number): { level: number; rewards: Reward[] } | null {
  const next = REWARDS.find((x) => x.level > level);
  if (!next) return null;
  return { level: next.level, rewards: REWARDS.filter((x) => x.level === next.level) };
}

export function rewardLevel(kind: RewardKind, ref: string): number {
  return REWARDS.find((x) => x.kind === kind && x.ref === ref)?.level ?? Infinity;
}

export function isUnlocked(level: number, kind: RewardKind, ref: string): boolean {
  return rewardLevel(kind, ref) <= level;
}

/** `belt` and `goldbelt` exclude each other; the later one in the list wins. */
export const EXCLUSIVE_OUTFITS: readonly OutfitId[][] = [['belt', 'goldbelt']];

export interface Equipped { title: TitleId; outfits: OutfitId[]; finish: FinishId | null; theme: ThemeId }

/** Drops anything above `level`; falls back to rookie, no outfits, no finish, default theme. */
export function resolveEquipped(settings: Pick<Settings, 'title' | 'outfits' | 'finish' | 'theme'>, level: number): Equipped {
  let outfits = settings.outfits.filter((o) => isUnlocked(level, 'outfit', o));
  for (const group of EXCLUSIVE_OUTFITS) {
    const last = outfits.reduce((acc, o, i) => (group.includes(o) ? i : acc), -1);
    outfits = outfits.filter((o, i) => !group.includes(o) || i === last);
  }
  return {
    title: isUnlocked(level, 'title', settings.title) ? settings.title : 'rookie',
    outfits,
    finish: settings.finish && isUnlocked(level, 'finish', settings.finish) ? settings.finish : null,
    theme: settings.theme === 'default' || isUnlocked(level, 'theme', settings.theme) ? settings.theme : 'default',
  };
}
