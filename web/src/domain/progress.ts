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

export interface SessionXpInput { id: number; localDate: string; workSets: number }

export interface Progress {
  totalXp: number;
  level: number;
  /** XP at which the current level began. */
  levelStartXp: number;
  /** Null at the top level. */
  nextLevelXp: number | null;
  /** Includes the current week if it already qualifies. */
  streakWeeks: number;
  /** The current week's multiplier. */
  multiplier: number;
  /** Training days so far this week. */
  weekDays: number;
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
  awards: Map<number, { xp: number; multiplier: number }>;
}

function walk(sessions: SessionXpInput[], today: string): Walk {
  const byWeek = new Map<string, SessionXpInput[]>();
  for (const s of sessions) {
    const week = startOfWeek(s.localDate, 'MONDAY');
    const list = byWeek.get(week);
    if (list) list.push(s);
    else byWeek.set(week, [s]);
  }

  const awards = new Map<number, { xp: number; multiplier: number }>();
  const currentWeek = startOfWeek(today, 'MONDAY');
  const weeks = [...byWeek.keys()].sort();
  let streak = 0;
  let totalXp = 0;
  let current = { multiplier: 1, days: 0, streak: 0 };

  if (weeks.length === 0) return { totalXp, streakWeeks: 0, multiplier: 1, weekDays: 0, awards };

  const last = weeks[weeks.length - 1] > currentWeek ? weeks[weeks.length - 1] : currentWeek;
  for (let week = weeks[0]; week <= last; week = addWeeks(week, 1)) {
    const multiplier = multiplierFor(streak);
    const days = new Set<string>();
    for (const s of byWeek.get(week) ?? []) {
      const xp = Math.round(sessionBaseXp(s.workSets) * multiplier);
      awards.set(s.id, { xp, multiplier });
      totalXp += xp;
      if (s.workSets > 0) days.add(s.localDate);
    }
    const qualified = days.size >= STREAK_DAYS;
    if (week === currentWeek) current = { multiplier, days: days.size, streak: streak + (qualified ? 1 : 0) };
    // The running week never breaks the streak; only a finished week does.
    if (week < currentWeek) streak = qualified ? streak + 1 : 0;
  }

  // A today before every session leaves the current week outside the walk.
  if (currentWeek < weeks[0]) current = { multiplier: 1, days: 0, streak: 0 };
  return { totalXp, streakWeeks: current.streak, multiplier: current.multiplier, weekDays: current.days, awards };
}

/** `bonusXp` is XP earned outside workouts (achievements); the streak multiplier does not apply to it. */
export function computeProgress(sessions: SessionXpInput[], today: string, bonusXp = 0): Progress {
  const w = walk(sessions, today);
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
  };
}

/** The XP one session earned, with the multiplier its week had. */
export function sessionAward(sessions: SessionXpInput[], sessionId: number): { xp: number; multiplier: number } | null {
  const last = sessions.reduce((max, s) => (s.localDate > max ? s.localDate : max), sessions[0]?.localDate ?? '');
  return walk(sessions, last || '1970-01-05').awards.get(sessionId) ?? null;
}
