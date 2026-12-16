import { addDays, dayOfWeek } from './dates';
import { levelForXp } from './progress';

export const QUESTS_LEVEL = 12;
/** A Monday. Weeks before it never have quests, so importing old history earns no quest XP. */
export const QUESTS_START = '2026-12-14';

export type QuestId =
  | 'muscle-sets' | 'weekday' | 'heavy' | 'five-days' | 'more-sets' | 'volume' | 'bodyweight'
  | 'calves' | 'forearms' | 'abs';

export interface Quest {
  id: QuestId;
  text: string;
  xp: number;
  target: number;
  /** Progress so far, never above the target. */
  value: number;
  done: boolean;
}

/** A completed working set of a finished session. */
export interface QuestSet { localDate: string; exerciseId: number; weightKg: number | null; reps: number }
export interface QuestExercise { name: string; primaryMuscles: string[] }

export interface QuestInput {
  /** The Monday that starts the week. */
  weekStart: string;
  /** Every completed working set of every finished session; the function picks the weeks it needs. */
  sets: readonly QuestSet[];
  exercises: ReadonlyMap<number, QuestExercise>;
  bodyweightDates: readonly string[];
}

const QUEST_XP: Record<QuestId, number> = {
  'muscle-sets': 150, weekday: 150, heavy: 250, 'five-days': 300, 'more-sets': 200, volume: 250, bodyweight: 150,
  calves: 150, forearms: 150, abs: 200,
};
const POOL: readonly QuestId[] = [
  'muscle-sets', 'weekday', 'heavy', 'five-days', 'more-sets', 'volume', 'bodyweight', 'calves', 'forearms', 'abs',
];
/** First week of quests added after launch, so weeks already drawn keep their quests and XP. */
export const QUEST_SINCE: Partial<Record<QuestId, string>> = {
  calves: '2026-12-21', forearms: '2026-12-21', abs: '2026-12-21',
};
const FIXED_MUSCLE: Partial<Record<QuestId, { muscle: string; sets: number }>> = {
  calves: { muscle: 'Calves', sets: 10 },
  forearms: { muscle: 'Forearms', sets: 8 },
  abs: { muscle: 'Abs', sets: 12 },
};

const QUESTS_PER_WEEK = 3;
const LOOKBACK_WEEKS = 4;
const MUSCLE_SETS = 8;
const FIVE_DAYS = 5;
const BODYWEIGHT_ENTRIES = 3;
const MIN_MORE_SETS = 20;
const GROWTH = 1.1;
const HEAVY_FRACTION = 0.85;
const HEAVY_LIFTS = ['Squat', 'Bench press', 'Deadlift', 'Overhead press'];
const HEAVY_MAX_REPS = 12;
const WEEKDAYS = [2, 3, 4, 5, 6];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EPSILON = 1e-6;

/** FNV-1a: the same week always draws the same quests, on every device and after a restore. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A week has quests from the start date on, once the workout-only level has reached the quest level. */
export function questsUnlocked(weekStart: string, workoutXpBefore: number): boolean {
  return weekStart >= QUESTS_START && levelForXp(workoutXpBefore) >= QUESTS_LEVEL;
}

interface Context {
  weekStart: string;
  week: QuestSet[];
  previous: QuestSet[];
  /** Every set dated before the week. */
  before: QuestSet[];
  days: Set<string>;
  exercises: ReadonlyMap<number, QuestExercise>;
  bodyweightCount: number;
  /** Lower-case muscles of the muscle quests drawn so far, so one week never asks for the same muscle twice. */
  takenMuscles: Set<string>;
}

function make(id: QuestId, text: string, target: number, raw: number, round = (n: number) => n): Quest {
  const done = raw >= target - EPSILON;
  return { id, text, xp: QUEST_XP[id], target, value: done ? target : round(raw), done };
}

function pick<T>(list: readonly T[], weekStart: string, id: QuestId): T {
  return list[hash(`${weekStart}:${id}:param`) % list.length];
}

const kg = (s: QuestSet) => (s.weightKg ?? 0) * s.reps;

const hasPrimary = (c: Context, exerciseId: number, muscle: string) =>
  c.exercises.get(exerciseId)?.primaryMuscles.some((m) => m.toLowerCase() === muscle.toLowerCase()) ?? false;

/** Called only while the week still needs quests, and every quest it returns is drawn. */
function resolve(id: QuestId, c: Context): Quest | null {
  const fixed = FIXED_MUSCLE[id];
  if (fixed) {
    const key = fixed.muscle.toLowerCase();
    if (c.takenMuscles.has(key) || ![...c.exercises.keys()].some((e) => hasPrimary(c, e, key))) return null;
    c.takenMuscles.add(key);
    const sets = c.week.filter((s) => hasPrimary(c, s.exerciseId, key)).length;
    return make(id, `${fixed.sets} sets for ${fixed.muscle}`, fixed.sets, sets);
  }
  switch (id) {
    case 'muscle-sets': {
      const muscles = [...new Set(c.previous.flatMap((s) => c.exercises.get(s.exerciseId)?.primaryMuscles ?? []))].sort();
      if (muscles.length === 0) return null;
      const muscle = pick(muscles, c.weekStart, id);
      if (c.takenMuscles.has(muscle.toLowerCase())) return null;
      c.takenMuscles.add(muscle.toLowerCase());
      const sets = c.week.filter((s) => c.exercises.get(s.exerciseId)?.primaryMuscles.includes(muscle)).length;
      return make(id, `${MUSCLE_SETS} sets for ${muscle}`, MUSCLE_SETS, sets);
    }
    case 'weekday': {
      const day = pick(WEEKDAYS, c.weekStart, id);
      const trained = [...c.days].some((d) => dayOfWeek(d) === day);
      return make(id, `Train on ${WEEKDAY_NAMES[day]}`, 1, trained ? 1 : 0);
    }
    case 'heavy': {
      // From earlier sets, never the stored 1RM, so editing a 1RM cannot change past quests.
      const name = pick(HEAVY_LIFTS, c.weekStart, id);
      const ids = new Set(
        [...c.exercises].filter(([, e]) => e.name.toLowerCase() === name.toLowerCase()).map(([exerciseId]) => exerciseId),
      );
      const best = c.before
        .filter((s) => ids.has(s.exerciseId) && s.reps >= 1 && s.reps <= HEAVY_MAX_REPS)
        .reduce((max, s) => Math.max(max, (s.weightKg ?? 0) * (1 + s.reps / 30)), 0);
      if (best <= 0) return null;
      const hit = c.week.some((s) => ids.has(s.exerciseId) && s.reps >= 1 && (s.weightKg ?? 0) >= best * HEAVY_FRACTION - EPSILON);
      return make(id, `A ${name} set at 85% of 1RM`, 1, hit ? 1 : 0);
    }
    case 'five-days':
      return make(id, `Train on ${FIVE_DAYS} days`, FIVE_DAYS, c.days.size);
    case 'more-sets': {
      const target = Math.max(MIN_MORE_SETS, Math.round((GROWTH * c.previous.length) / LOOKBACK_WEEKS));
      return make(id, `${target} working sets`, target, c.week.length);
    }
    case 'volume': {
      const previousKg = c.previous.reduce((sum, s) => sum + kg(s), 0);
      const tonnes = Math.round((GROWTH * previousKg) / LOOKBACK_WEEKS / 1000 * 2) / 2;
      if (tonnes <= 0) return null;
      const weekTonnes = c.week.reduce((sum, s) => sum + kg(s), 0) / 1000;
      // Rounded down so a bar never reads as complete before the quest is.
      return make(id, `Move ${tonnes} t`, tonnes, weekTonnes, (n) => Math.floor(n * 10) / 10);
    }
    case 'bodyweight':
      return make(id, `Log your bodyweight ${BODYWEIGHT_ENTRIES} times`, BODYWEIGHT_ENTRIES, c.bodyweightCount);
    default:
      return null;
  }
}

/**
 * The week's three quests. Targets come only from the sets before it, so they hold still
 * while the week runs; progress comes from the week's own sets and bodyweight entries. Does not check the gate.
 */
export function weekQuests(input: QuestInput): Quest[] {
  const { weekStart } = input;
  const weekEnd = addDays(weekStart, 7);
  const previousStart = addDays(weekStart, -7 * LOOKBACK_WEEKS);
  const week = input.sets.filter((s) => s.localDate >= weekStart && s.localDate < weekEnd);
  const context: Context = {
    weekStart,
    week,
    previous: input.sets.filter((s) => s.localDate >= previousStart && s.localDate < weekStart),
    before: input.sets.filter((s) => s.localDate < weekStart),
    days: new Set(week.map((s) => s.localDate)),
    exercises: input.exercises,
    bodyweightCount: input.bodyweightDates.filter((d) => d >= weekStart && d < weekEnd).length,
    takenMuscles: new Set(),
  };
  // Filtering keeps the hash order of the rest, so a week keeps its draw after quests are added.
  const pool = POOL.filter((id) => !QUEST_SINCE[id] || weekStart >= QUEST_SINCE[id]);
  const order = pool.map((id) => ({ id, h: hash(`${weekStart}:${id}`) })).sort((a, b) => a.h - b.h || (a.id < b.id ? -1 : 1));
  const quests: Quest[] = [];
  for (const { id } of order) {
    if (quests.length === QUESTS_PER_WEEK) break;
    const quest = resolve(id, context);
    if (quest) quests.push(quest);
  }
  return quests;
}
