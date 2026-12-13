import { getDb } from '../db/connection';
import type { Exercise } from '../db/types';
import { rangeStartDate, type ChartRange } from '../domain/chartRange';
import { addDays, addWeeks, daysBetween } from '../domain/dates';
import { bestE1rm, e1rmFormulaOf, e1rmPoints, type E1rmPoint, type E1rmSetInput } from '../domain/e1rm';
import { exerciseWeekly, type ExerciseWeek } from '../domain/exerciseWeekly';
import { weeklyLoad, weekStartOf, type LoadSetInput, type MuscleTarget } from '../domain/weeklyLoad';
import { listAllMappings, listExercises, listMuscles } from './library';
import { getSettings } from './settings';

export interface CompletedSetRow {
  sessionId: number;
  localDate: string;
  exerciseId: number;
  weightKg: number | null;
  reps: number;
  isWarmup: boolean;
}

export interface MuscleBar { muscleId: number; name: string; sets: number; volumeKg: number }
export interface TrendWeek { weekStart: string; sets: number }

export interface MuscleLoadView {
  weekStart: string;
  isCurrentWeek: boolean;
  firstYear: number;
  bars: MuscleBar[];
  /** Weighted sets per week, oldest first, for the picked muscle or all muscles together. */
  trend: TrendWeek[];
  trendMuscle: string | null;
}

export interface ExerciseLoadView {
  /** Oldest first, empty weeks included. */
  weeks: ExerciseWeek[];
  hasAnyData: boolean;
}

export interface OneRmRow { exercise: Exercise; estimateKg: number | null }

export interface BigThreeLift {
  exerciseId: number;
  name: string;
  e1rmKg: number | null;
  source: 'estimate' | 'one-rm' | null;
}

interface CompletedDbRow {
  session_id: number;
  local_date: string;
  exercise_id: number;
  weight_kg: number | null;
  reps: number;
  is_warmup: number;
}

const COMPLETED_SETS =
  'SELECT s.id AS session_id, s.local_date, se.exercise_id, e.weight_kg, e.reps, e.is_warmup ' +
  'FROM set_entry e JOIN session_exercise se ON se.id = e.session_exercise_id ' +
  'JOIN workout_session s ON s.id = se.session_id ' +
  'WHERE e.is_completed = 1 AND s.finished_at IS NOT NULL';

const toRow = (r: CompletedDbRow): CompletedSetRow => ({
  sessionId: r.session_id,
  localDate: r.local_date,
  exerciseId: r.exercise_id,
  weightKg: r.weight_kg,
  reps: r.reps,
  isWarmup: r.is_warmup !== 0,
});

function setsForExercise(exerciseId: number): CompletedSetRow[] {
  return getDb()
    .all<CompletedDbRow>(`${COMPLETED_SETS} AND se.exercise_id = ? ORDER BY s.local_date, s.started_at`, [exerciseId])
    .map(toRow);
}

function setsInRange(from: string, to: string): CompletedSetRow[] {
  return getDb()
    .all<CompletedDbRow>(`${COMPLETED_SETS} AND s.local_date BETWEEN ? AND ? ORDER BY s.local_date`, [from, to])
    .map(toRow);
}

const toE1rmInput = (r: CompletedSetRow): E1rmSetInput => ({
  sessionId: r.sessionId,
  date: r.localDate,
  weightKg: r.weightKg,
  reps: r.reps,
  warmup: r.isWarmup,
});

const toLoadInput = (r: CompletedSetRow): LoadSetInput => ({
  date: r.localDate,
  exerciseId: r.exerciseId,
  weightKg: r.weightKg,
  reps: r.reps,
  warmup: r.isWarmup,
});

function muscleTargets(): Map<number, MuscleTarget[]> {
  const targets = new Map<number, MuscleTarget[]>();
  for (const m of listAllMappings()) {
    const list = targets.get(m.exerciseId) ?? [];
    list.push({ muscleId: m.muscleGroupId, primary: m.role === 'PRIMARY' });
    targets.set(m.exerciseId, list);
  }
  return targets;
}

/** Best e1RM per session for one exercise, all time, oldest first. */
export function exerciseE1rm(exerciseId: number): E1rmPoint[] {
  const formula = e1rmFormulaOf(getSettings().e1rmFormula);
  return e1rmPoints(setsForExercise(exerciseId).map(toE1rmInput), formula);
}

export function exerciseLoad(exerciseId: number, range: ChartRange, today: string): ExerciseLoadView {
  const inputs = setsForExercise(exerciseId).map(toLoadInput);
  const working = inputs.filter((s) => !s.warmup);
  if (working.length === 0) return { weeks: [], hasAnyData: false };
  const oldest = working.reduce((min, s) => (s.date < min ? s.date : min), working[0].date);
  const from = rangeStartDate(range, today) ?? oldest;
  return { weeks: exerciseWeekly(inputs, getSettings().weekStart, from, today), hasAnyData: true };
}

export function muscleLoad(date: string, range: ChartRange, trendMuscleId: number | null, today: string): MuscleLoadView {
  const weekStart = getSettings().weekStart;
  const week = weekStartOf(date, weekStart);
  const oldest = getDb().get<{ d: string | null }>(
    'SELECT MIN(local_date) AS d FROM workout_session WHERE finished_at IS NOT NULL',
  )?.d ?? null;
  const candidate = rangeStartDate(range, week) ?? oldest ?? week;
  const from = weekStartOf(candidate > week ? week : candidate, weekStart);

  const sets = setsInRange(from, addDays(week, 6)).map(toLoadInput);
  const weeks = new Map(weeklyLoad(sets, muscleTargets(), weekStart).map((w) => [w.weekStart, w.muscles]));
  const names = new Map(listMuscles(true).map((m) => [m.id, m.name]));

  const bars = [...(weeks.get(week)?.values() ?? [])]
    .map((m) => ({ muscleId: m.muscleId, name: names.get(m.muscleId) ?? '?', sets: m.weightedSets, volumeKg: m.volumeKg }))
    .sort((a, b) => b.sets - a.sets);

  const trend: TrendWeek[] = [];
  const count = Math.round(daysBetween(from, week) / 7) + 1;
  for (let i = 0; i < count; i++) {
    const w = addWeeks(from, i);
    const muscles = weeks.get(w);
    let value = 0;
    if (muscles) {
      for (const m of muscles.values()) {
        if (trendMuscleId === null || m.muscleId === trendMuscleId) value += m.weightedSets;
      }
    }
    trend.push({ weekStart: w, sets: value });
  }

  return {
    weekStart: week,
    isCurrentWeek: week >= weekStartOf(today, weekStart),
    firstYear: Number((oldest ?? today).slice(0, 4)),
    bars,
    trend,
    trendMuscle: trendMuscleId === null ? null : (names.get(trendMuscleId) ?? null),
  };
}

/** Active exercises with their best estimate over all finished sessions. */
export function oneRmRows(): OneRmRow[] {
  const formula = e1rmFormulaOf(getSettings().e1rmFormula);
  const byExercise = new Map<number, E1rmSetInput[]>();
  for (const r of getDb().all<CompletedDbRow>(COMPLETED_SETS).map(toRow)) {
    const list = byExercise.get(r.exerciseId) ?? [];
    list.push(toE1rmInput(r));
    byExercise.set(r.exerciseId, list);
  }
  return listExercises().map((exercise) => ({
    exercise,
    estimateKg: bestE1rm(byExercise.get(exercise.id) ?? [], formula),
  }));
}

const BIG_THREE = ['squat', 'bench press', 'deadlift'];

/** Squat, bench press and deadlift (archived included): current estimate, else the stored 1RM. Absent lifts are skipped. */
export function getBigThree(): BigThreeLift[] {
  const formula = e1rmFormulaOf(getSettings().e1rmFormula);
  const all = listExercises(true);
  const lifts: BigThreeLift[] = [];
  for (const key of BIG_THREE) {
    const exercise = all.find((e) => e.name.toLowerCase() === key);
    if (!exercise) continue;
    const sets = getDb()
      .all<CompletedDbRow>(`${COMPLETED_SETS} AND se.exercise_id = ?`, [exercise.id])
      .map((r) => toE1rmInput(toRow(r)));
    const estimate = bestE1rm(sets, formula);
    const source = estimate !== null ? 'estimate' : exercise.oneRmKg !== null ? 'one-rm' : null;
    lifts.push({ exerciseId: exercise.id, name: exercise.name, e1rmKg: estimate ?? exercise.oneRmKg, source });
  }
  return lifts;
}

/** Adopt all and Clear all: one transaction instead of one call per exercise. */
export function setOneRms(updates: { id: number; oneRmKg: number | null }[]): void {
  const db = getDb();
  db.tx(() => {
    for (const u of updates) db.run('UPDATE exercise SET one_rm_kg = ? WHERE id = ?', [u.oneRmKg, u.id]);
  });
}
