import { getDb } from '../db/connection';
import { startOfWeek, todayLocal } from '../domain/dates';
import { workoutXpBeforeWeeks, type SessionXpInput } from '../domain/progress';
import {
  QUESTS_START, questsUnlocked, weekQuests, type Quest, type QuestExercise, type QuestSet,
} from '../domain/quests';
import { listAllMappings, listExercises } from './library';
import { listSickDays } from './sickDays';

export interface WeekQuests { weekStart: string; unlocked: boolean; quests: Quest[] }

export interface DoneQuest { weekStart: string; quest: Quest }

/** Lives here rather than in progress.ts, which imports this module. */
export function finishedSessions(): SessionXpInput[] {
  return getDb()
    .all<{ id: number; local_date: string; work_sets: number }>(
      `SELECT w.id, w.local_date,
              (SELECT COUNT(*) FROM set_entry s JOIN session_exercise x ON x.id = s.session_exercise_id
                WHERE x.session_id = w.id AND s.is_completed = 1 AND s.is_warmup = 0) AS work_sets
         FROM workout_session w
        WHERE w.finished_at IS NOT NULL
        ORDER BY w.local_date, w.started_at`,
    )
    .map((r) => ({ id: r.id, localDate: r.local_date, workSets: r.work_sets }));
}

interface SessionSet extends QuestSet { sessionId: number }

interface QuestData {
  sessions: SessionXpInput[];
  sets: SessionSet[];
  exercises: Map<number, QuestExercise>;
  bodyweightDates: string[];
  sickDays: string[];
}

function loadData(): QuestData {
  const db = getDb();
  const sets = db
    .all<{ session_id: number; local_date: string; exercise_id: number; weight_kg: number | null; reps: number }>(
      `SELECT w.id AS session_id, w.local_date, se.exercise_id, s.weight_kg, s.reps
         FROM set_entry s
         JOIN session_exercise se ON se.id = s.session_exercise_id
         JOIN workout_session w ON w.id = se.session_id
        WHERE w.finished_at IS NOT NULL AND s.is_completed = 1 AND s.is_warmup = 0`,
    )
    .map((r) => ({
      sessionId: r.session_id, localDate: r.local_date, exerciseId: r.exercise_id, weightKg: r.weight_kg, reps: r.reps,
    }));
  const primary = new Map<number, string[]>();
  for (const m of listAllMappings()) {
    if (m.role !== 'PRIMARY') continue;
    primary.set(m.exerciseId, [...(primary.get(m.exerciseId) ?? []), m.muscleName]);
  }
  const exercises = new Map(
    listExercises(true).map((e) => [e.id, { name: e.name, primaryMuscles: primary.get(e.id) ?? [] }]),
  );
  const bodyweightDates = db.all<{ local_date: string }>('SELECT local_date FROM bodyweight_entry').map((r) => r.local_date);
  return { sessions: finishedSessions(), sets, exercises, bodyweightDates, sickDays: listSickDays() };
}

/** Every quest of every eligible week, the finished ones marked; weeks before the quests began are skipped. */
function evaluate(data: QuestData, today: string): DoneQuest[] {
  const xpBefore = workoutXpBeforeWeeks(data.sessions, today, data.sickDays);
  const result: DoneQuest[] = [];
  for (const [weekStart, xp] of [...xpBefore].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (weekStart < QUESTS_START || !questsUnlocked(weekStart, xp)) continue;
    for (const quest of weekQuests({ weekStart, ...data })) result.push({ weekStart, quest });
  }
  return result;
}

const finished = (list: DoneQuest[]) => list.filter((d) => d.quest.done);

export function getWeekQuests(): WeekQuests {
  const today = todayLocal();
  const weekStart = startOfWeek(today, 'MONDAY');
  const data = loadData();
  const xp = workoutXpBeforeWeeks(data.sessions, today, data.sickDays).get(weekStart) ?? 0;
  if (!questsUnlocked(weekStart, xp)) return { weekStart, unlocked: false, quests: [] };
  return { weekStart, unlocked: true, quests: weekQuests({ weekStart, ...data }) };
}

/** Derived from history every time, like achievements, so edits and backup restores never leave it stale. */
export function getQuestXp(): number {
  return finished(evaluate(loadData(), todayLocal())).reduce((sum, d) => sum + d.quest.xp, 0);
}

/** The quests that are done with the session and were not without it, oldest week first. */
export function getNewQuests(sessionId: number): DoneQuest[] {
  const data = loadData();
  const today = todayLocal();
  const without = new Set(
    finished(evaluate({
      ...data,
      sessions: data.sessions.filter((s) => s.id !== sessionId),
      sets: data.sets.filter((s) => s.sessionId !== sessionId),
    }, today)).map((d) => `${d.weekStart}:${d.quest.id}`),
  );
  return finished(evaluate(data, today)).filter((d) => !without.has(`${d.weekStart}:${d.quest.id}`));
}
