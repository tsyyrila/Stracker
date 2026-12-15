export type Lift = 'squat' | 'bench' | 'deadlift' | 'ohp' | 'incline';
export type Tier = 'bronze' | 'silver' | 'gold' | 'titanium' | 'purple';

export const BAR_KG = 20;
export const XP_PER_MONTH = 100;
/** Heaviest first, as they stack outward from the collar. */
export const PLATE_SIZES_KG = [20, 10, 5, 2.5];

interface LiftTarget { kg: number; months: number }

function targets(kgs: number[], months: number[]): LiftTarget[] {
  return kgs.map((kg, i) => ({ kg, months: months[i] }));
}

/**
 * In the order the page shows them; matched to exercises by name, case ignored. One target per tier. `months` is the
 * training an average lifter needs to reach the weight, and an achievement is worth XP_PER_MONTH for each month.
 */
export const LIFTS: readonly { lift: Lift; name: string; targets: readonly LiftTarget[] }[] = [
  { lift: 'squat', name: 'Squat', targets: targets([60, 100, 140, 180, 220], [1.25, 15, 45, 105, 120]) },
  { lift: 'bench', name: 'Bench press', targets: targets([60, 100, 140, 180, 220], [2.5, 30, 90, 210, 240]) },
  { lift: 'deadlift', name: 'Deadlift', targets: targets([60, 100, 140, 180, 220], [0.75, 9, 27, 63, 72]) },
  { lift: 'ohp', name: 'Overhead press', targets: targets([40, 60, 80, 100, 120], [2, 24, 72, 150, 220]) },
  { lift: 'incline', name: 'Incline bench press', targets: targets([60, 100, 120, 140, 180], [6, 60, 110, 170, 250]) },
];

export function liftName(lift: Lift): string {
  return LIFTS.find((l) => l.lift === lift)?.name ?? lift;
}

export const TIERS: readonly Tier[] = ['bronze', 'silver', 'gold', 'titanium', 'purple'];
export const TIER_NAMES: Record<Tier, string> = {
  bronze: 'Bronze', silver: 'Silver', gold: 'Gold', titanium: 'Titanium', purple: 'Purple',
};

// Guards against weights stored as 99.99999 after a unit conversion.
const EPSILON_KG = 1e-6;

/** `rank` is the tier's position, 1 to 5. */
export function achievementXp(lift: Lift, rank: number): number {
  const target = LIFTS.find((l) => l.lift === lift)?.targets[rank - 1];
  return target ? Math.round(target.months * XP_PER_MONTH) : 0;
}

/** The plates on each side of a 20 kg bar loaded to `kg`, heaviest first (nearest the collar). */
export function platesPerSide(kg: number): number[] {
  let left = (kg - BAR_KG) / 2;
  const plates: number[] = [];
  for (const size of PLATE_SIZES_KG) {
    while (left >= size) {
      plates.push(size);
      left -= size;
    }
  }
  return plates;
}

/** A session's heaviest completed set of one lift. */
export interface LiftSession { lift: Lift; sessionId: number; localDate: string; weightKg: number }

export interface Achievement {
  lift: Lift;
  /** The tier's position, 1 to 5. */
  rank: number;
  weightKg: number;
  tier: Tier;
  xp: number;
  /** The date of the first session that reached the weight, null while locked. */
  unlockedOn: string | null;
  unlockedBy: number | null;
}

export interface LiftAchievements {
  lift: Lift;
  name: string;
  bestKg: number | null;
  /** One per tier, lowest first. */
  achievements: Achievement[];
}

/** Unlocks every tier at the first session that lifted its weight. `sessions` must be oldest first. */
export function evaluateAchievements(sessions: LiftSession[]): LiftAchievements[] {
  return LIFTS.map(({ lift, name, targets: liftTargets }) => {
    const own = sessions.filter((s) => s.lift === lift);
    const achievements = TIERS.map((tier, i): Achievement => {
      const rank = i + 1;
      const weightKg = liftTargets[i].kg;
      const first = own.find((s) => s.weightKg >= weightKg - EPSILON_KG);
      return {
        lift, rank, weightKg, tier, xp: achievementXp(lift, rank),
        unlockedOn: first?.localDate ?? null, unlockedBy: first?.sessionId ?? null,
      };
    });
    const bestKg = own.length === 0 ? null : Math.max(...own.map((s) => s.weightKg));
    return { lift, name, bestKg, achievements };
  });
}

export function unlockedXp(lifts: LiftAchievements[]): number {
  return lifts.flatMap((l) => l.achievements).reduce((sum, a) => sum + (a.unlockedOn ? a.xp : 0), 0);
}

/**
 * The achievements that were locked without the session and are unlocked with it, lowest first. A backdated session
 * can become the first to reach a weight that a later session had already unlocked; that is not new.
 */
export function newlyUnlocked(sessions: LiftSession[], sessionId: number): Achievement[] {
  const before = evaluateAchievements(sessions.filter((s) => s.sessionId !== sessionId));
  const wasUnlocked = new Set(
    before.flatMap((l) => l.achievements).filter((x) => x.unlockedOn).map((x) => `${x.lift}-${x.rank}`),
  );
  return evaluateAchievements(sessions)
    .flatMap((l) => l.achievements)
    .filter((x) => x.unlockedBy === sessionId && !wasUnlocked.has(`${x.lift}-${x.rank}`));
}
