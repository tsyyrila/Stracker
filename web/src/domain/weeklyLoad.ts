import type { WeekStart } from '../db/types';
import { startOfWeek } from './dates';

export interface MuscleTarget { muscleId: number; primary: boolean }

export interface LoadSetInput {
  date: string;
  exerciseId: number;
  weightKg: number | null;
  reps: number | null;
  warmup: boolean;
  completed?: boolean;
}

export interface MuscleLoad { muscleId: number; weightedSets: number; volumeKg: number }
export interface WeekLoad { weekStart: string; muscles: Map<number, MuscleLoad> }
export interface GroupLoad { weightedSets: number; volumeKg: number }
export interface PlannedExercise { exerciseId: number; setCount: number }

export const PRIMARY_FACTOR = 1;
export const SECONDARY_FACTOR = 0.5;

export function muscleFactor(target: MuscleTarget): number {
  return target.primary ? PRIMARY_FACTOR : SECONDARY_FACTOR;
}

export function weekStartOf(date: string, weekStart: WeekStart): string {
  return startOfWeek(date, weekStart);
}

export function counts(set: LoadSetInput): boolean {
  return (set.completed ?? true) && !set.warmup;
}

export function setVolume(set: LoadSetInput): number {
  return (set.weightKg ?? 0) * (set.reps ?? 0);
}

export function perMuscle(sets: LoadSetInput[], muscles: Map<number, MuscleTarget[]>): Map<number, MuscleLoad> {
  const result = new Map<number, MuscleLoad>();
  for (const set of sets) {
    if (!counts(set)) continue;
    const volume = setVolume(set);
    for (const t of muscles.get(set.exerciseId) ?? []) {
      const f = muscleFactor(t);
      const cur = result.get(t.muscleId) ?? { muscleId: t.muscleId, weightedSets: 0, volumeKg: 0 };
      cur.weightedSets += f;
      cur.volumeKg += volume * f;
      result.set(t.muscleId, cur);
    }
  }
  return result;
}

/**
 * Load per muscle group (Chest, Back and so on). A set counts once per group, at the highest factor among the
 * group's muscles its exercise targets: a bench press set is one chest set, not 1.5 for chest and front delts.
 */
export function perGroup(
  sets: LoadSetInput[],
  muscles: Map<number, MuscleTarget[]>,
  groupOf: Map<number, string>,
): Map<string, GroupLoad> {
  const result = new Map<string, GroupLoad>();
  for (const set of sets) {
    if (!counts(set)) continue;
    const factors = new Map<string, number>();
    for (const t of muscles.get(set.exerciseId) ?? []) {
      const group = groupOf.get(t.muscleId);
      if (group !== undefined) factors.set(group, Math.max(factors.get(group) ?? 0, muscleFactor(t)));
    }
    const volume = setVolume(set);
    for (const [group, f] of factors) {
      const cur = result.get(group) ?? { weightedSets: 0, volumeKg: 0 };
      cur.weightedSets += f;
      cur.volumeKg += volume * f;
      result.set(group, cur);
    }
  }
  return result;
}

/** Counted sets by the start of their week. */
export function setsByWeek(sets: LoadSetInput[], weekStart: WeekStart): Map<string, LoadSetInput[]> {
  const byWeek = new Map<string, LoadSetInput[]>();
  for (const s of sets) {
    if (!counts(s)) continue;
    const week = weekStartOf(s.date, weekStart);
    const list = byWeek.get(week);
    if (list) list.push(s);
    else byWeek.set(week, [s]);
  }
  return byWeek;
}

// Weeks ordered oldest first; only weeks with at least one counted set appear.
export function weeklyLoad(sets: LoadSetInput[], muscles: Map<number, MuscleTarget[]>, weekStart: WeekStart): WeekLoad[] {
  const byWeek = setsByWeek(sets, weekStart);
  return [...byWeek.keys()].sort().map((week) => ({ weekStart: week, muscles: perMuscle(byWeek.get(week)!, muscles) }));
}

// Weighted planned sets per muscle, e.g. for one full program cycle.
export function plannedSets(exercises: PlannedExercise[], muscles: Map<number, MuscleTarget[]>): Map<number, number> {
  const result = new Map<number, number>();
  for (const e of exercises) {
    for (const t of muscles.get(e.exerciseId) ?? []) {
      result.set(t.muscleId, (result.get(t.muscleId) ?? 0) + e.setCount * muscleFactor(t));
    }
  }
  return result;
}
