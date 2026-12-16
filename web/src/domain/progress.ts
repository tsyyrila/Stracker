import { addWeeks, startOfWeek } from './dates';

export const STREAK_DAYS = 4;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 100;
export const LEVEL_XP = 45;
export const BASE_XP = 50;
export const XP_PER_SET = 5;
export const MAX_XP_SETS = 20;
export const MULTIPLIER_STEP = 0.1;
export const MAX_MULTIPLIER_WEEKS = 10;
export const FREEZE_EVERY_WEEKS = 8;
export const MAX_FREEZES = 2;

export interface SessionXpInput { id: number; localDate: string; workSets: number }

export interface Progress {
  totalXp: number;
  level: number;
  /** XP at which the current level began. */
  levelStartXp: number;
  /** Null at the top level. */
  nextLevelXp: number | null;
  /** Includes the current week if it already qualifies on training days alone. */
  streakWeeks: number;
  /** The current week's multiplier. */
  multiplier: number;
  /** Training days so far this week. */
  weekDays: number;
  /** Sick days marked this week on days without training. */
  weekSickDays: number;
  /** Streak freezes banked now; a missed finished week spends one instead of breaking the streak. */
  freezes: number;
}

export function sessionBaseXp(workSets: number): number {
  if (workSets <= 0) return 0;
  return BASE_XP + XP_PER_SET * Math.min(workSets, MAX_XP_SETS);
}

export function multiplierFor(streak: number): number {
  return 1 + MULTIPLIER_STEP * Math.min(Math.max(streak, 0), MAX_MULTIPLIER_WEEKS);
}

// Total XP for level L is LEVEL_XP * (L - 1)^2. 45 makes level 2 one workout (the least a workout earns is 55) and
// level 100 about 8 years of 4 workouts a week at around 16 working sets each.
export function xpForLevel(level: number): number {
  return LEVEL_XP * (level - 1) ** 2;
}

export function levelForXp(xp: number): number {
  let level = MIN_LEVEL + Math.floor(Math.sqrt(Math.max(xp, 0) / LEVEL_XP));
  // Guards the square root against rounding at exact boundaries.
  while (level > MIN_LEVEL && xpForLevel(level) > xp) level--;
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= xp) level++;
  return Math.min(MAX_LEVEL, level);
}

interface Walk {
  totalXp: number;
  streakWeeks: number;
  multiplier: number;
  weekDays: number;
  weekSickDays: number;
  freezes: number;
  awards: Map<number, { xp: number; multiplier: number }>;
  /** Workout XP earned before each walked week began; the weekly quests gate on it. */
  xpBefore: Map<string, number>;
}

function groupByWeek<T>(items: T[], dateOf: (item: T) => string): Map<string, T[]> {
  const byWeek = new Map<string, T[]>();
  for (const item of items) {
    const week = startOfWeek(dateOf(item), 'MONDAY');
    const list = byWeek.get(week);
    if (list) list.push(item);
    else byWeek.set(week, [item]);
  }
  return byWeek;
}

function walk(sessions: SessionXpInput[], today: string, sickDays: string[]): Walk {
  const byWeek = groupByWeek(sessions, (s) => s.localDate);
  const sickByWeek = groupByWeek(sickDays, (d) => d);
  const sickIn = (week: string, trained: Set<string>) =>
    new Set((sickByWeek.get(week) ?? []).filter((d) => !trained.has(d))).size;

  const awards = new Map<number, { xp: number; multiplier: number }>();
  const currentWeek = startOfWeek(today, 'MONDAY');
  const weeks = [...byWeek.keys()].sort();
  const xpBefore = new Map<string, number>();
  let streak = 0;
  let sinceEarn = 0;
  let freezes = 0;
  let totalXp = 0;
  // A today before every session leaves the current week outside the walk.
  let current = { multiplier: 1, days: 0, sick: sickIn(currentWeek, new Set()), streak: 0 };

  if (weeks.length === 0) {
    return { totalXp, streakWeeks: 0, multiplier: 1, weekDays: 0, weekSickDays: current.sick, freezes, awards, xpBefore };
  }

  const last = weeks[weeks.length - 1] > currentWeek ? weeks[weeks.length - 1] : currentWeek;
  for (let week = weeks[0]; week <= last; week = addWeeks(week, 1)) {
    const multiplier = multiplierFor(streak);
    xpBefore.set(week, totalXp);
    const days = new Set<string>();
    for (const s of byWeek.get(week) ?? []) {
      const xp = Math.round(sessionBaseXp(s.workSets) * multiplier);
      awards.set(s.id, { xp, multiplier });
      totalXp += xp;
      if (s.workSets > 0) days.add(s.localDate);
    }
    const sick = sickIn(week, days);
    const qualified = days.size >= STREAK_DAYS;
    // Sick days stand in for the missing training days: the week keeps the streak but does not add to it.
    const held = !qualified && days.size + sick >= STREAK_DAYS;
    if (week === currentWeek) current = { multiplier, days: days.size, sick, streak: streak + (qualified ? 1 : 0) };
    // The running week never breaks the streak or spends a freeze; only a finished week does.
    if (week < currentWeek && !held) {
      if (qualified) {
        streak++;
        if (++sinceEarn >= FREEZE_EVERY_WEEKS) {
          freezes = Math.min(MAX_FREEZES, freezes + 1);
          sinceEarn = 0;
        }
      } else if (freezes > 0) {
        freezes--;
      } else {
        // A broken streak restarts the count towards the next freeze.
        streak = 0;
        sinceEarn = 0;
      }
    }
  }

  return {
    totalXp, streakWeeks: current.streak, multiplier: current.multiplier, weekDays: current.days,
    weekSickDays: current.sick, freezes, awards, xpBefore,
  };
}

/**
 * `bonusXp` is XP earned outside workouts (achievements); the streak multiplier does not apply to it. `sickDays` are
 * the dates marked as sick: each counts as a training day towards a week's goal, so a week made up with them keeps
 * the streak, but only a week of real training days lengthens it.
 */
export function computeProgress(sessions: SessionXpInput[], today: string, bonusXp = 0, sickDays: string[] = []): Progress {
  const w = walk(sessions, today, sickDays);
  const totalXp = w.totalXp + bonusXp;
  const level = levelForXp(totalXp);
  return {
    totalXp,
    level,
    levelStartXp: xpForLevel(level),
    nextLevelXp: level >= MAX_LEVEL ? null : xpForLevel(level + 1),
    streakWeeks: w.streakWeeks,
    multiplier: w.multiplier,
    weekDays: w.weekDays,
    weekSickDays: w.weekSickDays,
    freezes: w.freezes,
  };
}

/** The XP one session earned, with the multiplier its week had. */
export function sessionAward(
  sessions: SessionXpInput[], sessionId: number, sickDays: string[] = [],
): { xp: number; multiplier: number } | null {
  const last = sessions.reduce((max, s) => (s.localDate > max ? s.localDate : max), sessions[0]?.localDate ?? '');
  return walk(sessions, last || '1970-01-05', sickDays).awards.get(sessionId) ?? null;
}

/** Workout-only XP before each week from the first session to the current one; no achievement or quest XP. */
export function workoutXpBeforeWeeks(sessions: SessionXpInput[], today: string, sickDays: string[] = []): Map<string, number> {
  return walk(sessions, today, sickDays).xpBefore;
}
