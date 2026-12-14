export type Lift = 'squat' | 'bench' | 'deadlift';
export type Tier = 'bronze' | 'silver' | 'gold' | 'titanium' | 'purple';

/** In the order the page shows them; matched to exercises by name, case ignored. */
export const LIFTS: readonly { lift: Lift; name: string }[] = [
  { lift: 'squat', name: 'Squat' },
  { lift: 'bench', name: 'Bench press' },
  { lift: 'deadlift', name: 'Deadlift' },
];

export function liftName(lift: Lift): string {
  return LIFTS.find((l) => l.lift === lift)?.name ?? lift;
}

export const BAR_KG = 20;
export const PLATE_KG = 20;
export const MAX_PLATES = 5;
export const TIERS: readonly Tier[] = ['bronze', 'silver', 'gold', 'titanium', 'purple'];
export const TIER_NAMES: Record<Tier, string> = {
  bronze: 'Bronze', silver: 'Silver', gold: 'Gold', titanium: 'Titanium', purple: 'Purple',
};

// Months of training an average lift takes to reach 1 to 5 plates a side, scaled per lift: deadlift comes sooner,
// squat a bit later and bench much later. An achievement is worth XP_PER_MONTH for each month.
export const BASE_MONTHS = [1, 12, 36, 84, 96];
export const LIFT_DIFFICULTY: Record<Lift, number> = { deadlift: 0.75, squat: 1.25, bench: 2.5 };
export const XP_PER_MONTH = 100;

// Guards against weights stored as 99.99999 after a unit conversion.
const EPSILON_KG = 1e-6;

/** The bar with `plates` 20 kg plates a side: 60, 100, 140, 180, 220 kg. */
export function plateTargetKg(plates: number): number {
  return BAR_KG + 2 * PLATE_KG * plates;
}

export function achievementXp(lift: Lift, plates: number): number {
  return Math.round(BASE_MONTHS[plates - 1] * LIFT_DIFFICULTY[lift] * XP_PER_MONTH);
}

/** A session's heaviest completed set of one lift. */
export interface LiftSession { lift: Lift; sessionId: number; localDate: string; weightKg: number }

export interface Achievement {
  lift: Lift;
  plates: number;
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
  /** One per plate count, 1 to 5. */
  achievements: Achievement[];
}

/** Unlocks every tier at the first session that lifted its weight. `sessions` must be oldest first. */
export function evaluateAchievements(sessions: LiftSession[]): LiftAchievements[] {
  return LIFTS.map(({ lift, name }) => {
    const own = sessions.filter((s) => s.lift === lift);
    const achievements = TIERS.map((tier, i): Achievement => {
      const plates = i + 1;
      const weightKg = plateTargetKg(plates);
      const first = own.find((s) => s.weightKg >= weightKg - EPSILON_KG);
      return {
        lift, plates, weightKg, tier, xp: achievementXp(lift, plates),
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
    before.flatMap((l) => l.achievements).filter((x) => x.unlockedOn).map((x) => `${x.lift}-${x.plates}`),
  );
  return evaluateAchievements(sessions)
    .flatMap((l) => l.achievements)
    .filter((x) => x.unlockedBy === sessionId && !wasUnlocked.has(`${x.lift}-${x.plates}`));
}
