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

// Weeks ordered oldest first; only weeks with at least one counted set appear.
export function weeklyLoad(sets: LoadSetInput[], muscles: Map<number, MuscleTarget[]>, weekStart: WeekStart): WeekLoad[] {
  const byWeek = new Map<string, LoadSetInput[]>();
  for (const s of sets) {
    if (!counts(s)) continue;
    const week = weekStartOf(s.date, weekStart);
    const list = byWeek.get(week);
    if (list) list.push(s);
    else byWeek.set(week, [s]);
  }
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
