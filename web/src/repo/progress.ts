import { getDb } from '../db/connection';
import { todayLocal } from '../domain/dates';
import { unlockedXp, type Achievement } from '../domain/achievements';
import {
  computeProgress, levelForXp, sessionAward, type Progress, type SessionXpInput,
} from '../domain/progress';
import { getAchievements, getNewAchievements } from './achievements';

function finishedSessions(): SessionXpInput[] {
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

export function getProgress(): Progress {
  return computeProgress(finishedSessions(), todayLocal(), unlockedXp(getAchievements()));
}

export interface SessionAward {
  xp: number;
  multiplier: number;
  /** The level after the workout's own XP, before its achievements. */
  level: number;
  leveledUp: boolean;
  /** What the session unlocked, lowest first, each with the level reached once its XP is added. */
  achievements: (Achievement & { level: number; leveledUp: boolean })[];
}

export function getSessionAward(sessionId: number): SessionAward | null {
  const sessions = finishedSessions();
  const award = sessionAward(sessions, sessionId);
  if (!award) return null;
  const lifts = getAchievements();
  const unlocked = getNewAchievements(sessionId);
  const { totalXp } = computeProgress(sessions, todayLocal(), unlockedXp(lifts));
  // Walk the toasts in the order they are shown: the workout first, then each achievement.
  let xp = totalXp - award.xp - unlocked.reduce((sum, a) => sum + a.xp, 0);
  const step = (gain: number) => {
    const before = levelForXp(xp);
    xp += gain;
    const level = levelForXp(xp);
    return { level, leveledUp: level > before };
  };
  const workout = step(award.xp);
  return { ...award, ...workout, achievements: unlocked.map((a) => ({ ...a, ...step(a.xp) })) };
}
