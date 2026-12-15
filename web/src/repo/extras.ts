import { getDb } from '../db/connection';
import { LIFTS } from '../domain/achievements';
import { addWeeks, startOfWeek } from '../domain/dates';
import { Epley, MAX_E1RM_REPS } from '../domain/e1rm';
import { STREAK_DAYS } from '../domain/progress';
import { getAchievements } from './achievements';
import { listAllMappings } from './library';
import { getMilestones } from './milestones';

// A record needs a real gain, not a rounding wobble from a unit conversion.
const EPSILON_KG = 1e-6;

interface WorkSet {
  sessionId: number;
  localDate: string;
  exerciseId: number;
  exerciseName: string;
  weightKg: number | null;
  reps: number;
}

/** Completed non-warmup sets of finished sessions, oldest session first. */
function workSets(): WorkSet[] {
  return getDb()
    .all<{ session_id: number; local_date: string; exercise_id: number; name: string; weight_kg: number | null; reps: number }>(
      `SELECT w.id AS session_id, w.local_date, se.exercise_id, x.name, s.weight_kg, s.reps
         FROM set_entry s
         JOIN session_exercise se ON se.id = s.session_exercise_id
         JOIN workout_session w ON w.id = se.session_id
         JOIN exercise x ON x.id = se.exercise_id
        WHERE w.finished_at IS NOT NULL AND s.is_completed = 1 AND s.is_warmup = 0
        ORDER BY w.local_date, w.started_at, w.id`,
    )
    .map((r) => ({
      sessionId: r.session_id, localDate: r.local_date, exerciseId: r.exercise_id, exerciseName: r.name,
      weightKg: r.weight_kg, reps: r.reps,
    }));
}

/** Days with at least one working set from `fromDate` on, oldest first. */
export function getTrainingDays(fromDate: string): { localDate: string; workSets: number }[] {
  return getDb()
    .all<{ local_date: string; work_sets: number }>(
      `SELECT w.local_date, COUNT(*) AS work_sets
         FROM set_entry s
         JOIN session_exercise se ON se.id = s.session_exercise_id
         JOIN workout_session w ON w.id = se.session_id
        WHERE w.finished_at IS NOT NULL AND s.is_completed = 1 AND s.is_warmup = 0 AND w.local_date >= ?
        GROUP BY w.local_date
        ORDER BY w.local_date`,
      [fromDate],
    )
    .map((r) => ({ localDate: r.local_date, workSets: r.work_sets }));
}

export interface RecordEntry {
  localDate: string;
  sessionId: number;
  exerciseName: string;
  kind: 'e1rm' | 'weight';
  valueKg: number;
  previousKg: number | null;
}

/**
 * Newest first. Each exercise's first session sets the baseline and is no record, and a tie is none either. A session
 * that beats both bests of its exercise gives one entry, the heavier set; only an e1RM gain gives an e1RM entry.
 */
export function getRecords(): RecordEntry[] {
  const byExercise = new Map<number, Map<number, { date: string; name: string; weight: number; e1rm: number }>>();
  for (const s of workSets()) {
    const weight = s.weightKg ?? 0;
    if (weight <= 0 || s.reps < 1) continue;
    const sessions = byExercise.get(s.exerciseId) ?? new Map();
    const entry = sessions.get(s.sessionId) ?? { date: s.localDate, name: s.exerciseName, weight: 0, e1rm: 0 };
    entry.weight = Math.max(entry.weight, weight);
    if (s.reps <= MAX_E1RM_REPS) entry.e1rm = Math.max(entry.e1rm, Epley.estimate(weight, s.reps));
    sessions.set(s.sessionId, entry);
    byExercise.set(s.exerciseId, sessions);
  }

  const records: RecordEntry[] = [];
  for (const sessions of byExercise.values()) {
    let bestWeight: number | null = null;
    let bestE1rm: number | null = null;
    for (const [sessionId, s] of sessions) {
      const base = { localDate: s.date, sessionId, exerciseName: s.name };
      if (bestWeight !== null && s.weight > bestWeight + EPSILON_KG) {
        records.push({ ...base, kind: 'weight', valueKg: s.weight, previousKg: bestWeight });
      } else if (bestE1rm !== null && s.e1rm > bestE1rm + EPSILON_KG) {
        records.push({ ...base, kind: 'e1rm', valueKg: s.e1rm, previousKg: bestE1rm });
      }
      bestWeight = Math.max(bestWeight ?? 0, s.weight);
      bestE1rm = Math.max(bestE1rm ?? 0, s.e1rm);
    }
  }
  return records.sort((a, b) =>
    a.localDate !== b.localDate ? (a.localDate < b.localDate ? 1 : -1) : b.sessionId - a.sessionId || a.exerciseName.localeCompare(b.exerciseName),
  );
}

export interface YearReview {
  year: number;
  /** Years with a finished session, newest first. */
  years: number[];
  trainingDays: number;
  workouts: number;
  workSets: number;
  tonnageKg: number;
  longestStreakWeeks: number;
  topMuscle: string | null;
  /** The five achievement lifts; `previousYearKg` is the best e1RM before the year began, so the gain is the year's. */
  bestLifts: { name: string; e1rmKg: number | null; previousYearKg: number | null }[];
  /** Lift achievements and lifetime milestones unlocked during the year. */
  achievementsUnlocked: number;
}

/** Longest run of consecutive Monday weeks that each had STREAK_DAYS training days, among weeks starting in `year`. */
function longestStreak(dates: Set<string>, year: number): number {
  const days = new Map<string, Set<string>>();
  for (const d of dates) {
    const week = startOfWeek(d, 'MONDAY');
    days.set(week, (days.get(week) ?? new Set()).add(d));
  }
  const qualified = new Set([...days].filter(([week, set]) => week.startsWith(String(year)) && set.size >= STREAK_DAYS).map(([w]) => w));
  let best = 0;
  for (const week of qualified) {
    if (qualified.has(addWeeks(week, -1))) continue;
    let run = 0;
    for (let w = week; qualified.has(w); w = addWeeks(w, 1)) run++;
    best = Math.max(best, run);
  }
  return best;
}

export function getYearReview(year: number): YearReview {
  const sets = workSets();
  const prefix = String(year);
  const inYear = sets.filter((s) => s.localDate.startsWith(prefix));

  const years = [...new Set(getDb()
    .all<{ y: string }>("SELECT DISTINCT substr(local_date, 1, 4) AS y FROM workout_session WHERE finished_at IS NOT NULL")
    .map((r) => Number(r.y)))].sort((a, b) => b - a);

  const dates = new Set(sets.map((s) => s.localDate));
  const primary = new Map<number, string[]>();
  for (const m of listAllMappings()) {
    if (m.role === 'PRIMARY') primary.set(m.exerciseId, [...(primary.get(m.exerciseId) ?? []), m.muscleName]);
  }
  const muscleSets = new Map<string, number>();
  for (const s of inYear) {
    for (const muscle of primary.get(s.exerciseId) ?? []) muscleSets.set(muscle, (muscleSets.get(muscle) ?? 0) + 1);
  }
  const topMuscle = [...muscleSets].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;

  const bestE1rm = (name: string, include: (date: string) => boolean): number | null => {
    let best: number | null = null;
    for (const s of sets) {
      const weight = s.weightKg ?? 0;
      if (s.exerciseName.toLowerCase() !== name || !include(s.localDate) || weight <= 0 || s.reps < 1 || s.reps > MAX_E1RM_REPS) continue;
      best = Math.max(best ?? 0, Epley.estimate(weight, s.reps));
    }
    return best;
  };
  const bestLifts = LIFTS.map((l) => ({
    name: l.name,
    e1rmKg: bestE1rm(l.name.toLowerCase(), (d) => d.startsWith(prefix)),
    previousYearKg: bestE1rm(l.name.toLowerCase(), (d) => d < `${prefix}-01-01`),
  }));

  const unlockedIn = (date: string | null) => date !== null && date.startsWith(prefix);
  const achievementsUnlocked =
    getAchievements().flatMap((l) => l.achievements).filter((a) => unlockedIn(a.unlockedOn)).length +
    getMilestones().flatMap((r) => r.milestones).filter((m) => unlockedIn(m.unlockedOn)).length;

  return {
    year,
    years,
    trainingDays: new Set(inYear.map((s) => s.localDate)).size,
    workouts: new Set(inYear.map((s) => s.sessionId)).size,
    workSets: inYear.length,
    tonnageKg: inYear.reduce((sum, s) => sum + (s.weightKg ?? 0) * s.reps, 0),
    longestStreakWeeks: longestStreak(dates, year),
    topMuscle,
    bestLifts,
    achievementsUnlocked,
  };
}
