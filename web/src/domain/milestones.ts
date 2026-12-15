import { TIERS, XP_PER_MONTH, type Tier } from './achievements';

export type MilestoneId = 'workouts' | 'sets' | 'tonnage';

export interface Milestone {
  id: MilestoneId;
  /** The tier's position, 1 to 5. */
  rank: number;
  /** Workouts, sets or tonnes. */
  target: number;
  tier: Tier;
  xp: number;
  /** "100 workouts", "1 000 t" */
  label: string;
  /** The date of the finished session at which the running count reached the target, null while locked. */
  unlockedOn: string | null;
  unlockedBy: number | null;
}

export interface MilestoneRow {
  id: MilestoneId;
  name: string;
  /** The lifetime count now; tonnes for tonnage. */
  value: number;
  milestones: Milestone[];
}

/** A finished session with at least one working set. */
export interface MilestoneSession { id: number; localDate: string; workSets: number; tonnageKg: number }

interface Track {
  id: MilestoneId;
  name: string;
  unit: string;
  targets: number[];
  /** Months of training an average lifter needs to reach the target; each month is worth XP_PER_MONTH. */
  months: number[];
  /** What one session adds to the running count. */
  gain(s: MilestoneSession): number;
}

export const MILESTONE_TRACKS: readonly Track[] = [
  {
    id: 'workouts', name: 'Workouts', unit: 'workouts',
    targets: [50, 100, 250, 500, 1000], months: [3, 6, 15, 30, 60], gain: () => 1,
  },
  {
    id: 'sets', name: 'Sets', unit: 'sets',
    targets: [1000, 5000, 10000, 25000, 50000], months: [4, 18, 36, 90, 180], gain: (s) => s.workSets,
  },
  {
    id: 'tonnage', name: 'Tonnage', unit: 't',
    targets: [100, 1000, 5000, 10000, 20000], months: [1, 8, 40, 78, 156], gain: (s) => s.tonnageKg / 1000,
  },
];

// Guards against a tonnage that is a hair under the target after summing many fractions.
const EPSILON = 1e-6;

/** "1 000" */
function grouped(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Unlocks every tier at the finished session where the running count reaches it. `sessions` must be oldest first. */
export function evaluateMilestones(sessions: MilestoneSession[]): MilestoneRow[] {
  const counted = sessions.filter((s) => s.workSets > 0);
  return MILESTONE_TRACKS.map((track) => {
    const unlockedAt: ({ date: string; id: number } | null)[] = track.targets.map(() => null);
    let running = 0;
    for (const s of counted) {
      running += track.gain(s);
      track.targets.forEach((target, i) => {
        if (!unlockedAt[i] && running >= target - EPSILON) unlockedAt[i] = { date: s.localDate, id: s.id };
      });
    }
    const milestones = track.targets.map((target, i): Milestone => ({
      id: track.id,
      rank: i + 1,
      target,
      tier: TIERS[i],
      xp: Math.round(track.months[i] * XP_PER_MONTH),
      label: `${grouped(target)} ${track.unit}`,
      unlockedOn: unlockedAt[i]?.date ?? null,
      unlockedBy: unlockedAt[i]?.id ?? null,
    }));
    return { id: track.id, name: track.name, value: running, milestones };
  });
}

export function unlockedMilestoneXp(rows: MilestoneRow[]): number {
  return rows.flatMap((r) => r.milestones).reduce((sum, m) => sum + (m.unlockedOn ? m.xp : 0), 0);
}

/**
 * The milestones that are locked without the session and unlocked with it, lowest first. A backdated session pushes
 * the count over a target, so the milestone is new even though another session is the one it unlocks at.
 */
export function newlyUnlockedMilestones(sessions: MilestoneSession[], sessionId: number): Milestone[] {
  const before = new Set(
    evaluateMilestones(sessions.filter((s) => s.id !== sessionId))
      .flatMap((r) => r.milestones).filter((m) => m.unlockedOn).map((m) => `${m.id}-${m.rank}`),
  );
  return evaluateMilestones(sessions)
    .flatMap((r) => r.milestones)
    .filter((m) => m.unlockedOn && !before.has(`${m.id}-${m.rank}`))
    .sort((a, b) => a.rank - b.rank);
}
