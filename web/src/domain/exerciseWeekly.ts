import type { WeekStart } from '../db/types';
import { addWeeks } from './dates';
import { counts, setVolume, weekStartOf, type LoadSetInput } from './weeklyLoad';

// topWeightKg is null when no counted set that week had a weight.
export interface ExerciseWeek { weekStart: string; sets: number; volumeKg: number; topWeightKg: number | null }

// Every week from the one holding `from` to the one holding `to`, oldest first, including empty weeks.
export function exerciseWeekly(sets: LoadSetInput[], weekStart: WeekStart, from: string, to: string): ExerciseWeek[] {
  const first = weekStartOf(from, weekStart);
  const last = weekStartOf(to, weekStart);
  if (last < first) return [];
  const byWeek = new Map<string, LoadSetInput[]>();
  for (const s of sets) {
    if (!counts(s)) continue;
    const week = weekStartOf(s.date, weekStart);
    const list = byWeek.get(week);
    if (list) list.push(s);
    else byWeek.set(week, [s]);
  }
  const result: ExerciseWeek[] = [];
  for (let week = first; week <= last; week = addWeeks(week, 1)) {
    const weekSets = byWeek.get(week) ?? [];
    const weights = weekSets.flatMap((s) => (s.weightKg === null ? [] : [s.weightKg]));
    result.push({
      weekStart: week,
      sets: weekSets.length,
      volumeKg: weekSets.reduce((sum, s) => sum + setVolume(s), 0),
      topWeightKg: weights.length === 0 ? null : Math.max(...weights),
    });
  }
  return result;
}
