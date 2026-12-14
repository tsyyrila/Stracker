import { getDb } from '../db/connection';
import { todayLocal } from '../domain/dates';
import {
  computeProgress, levelForXp, sessionAward, type Progress, type SessionXpInput,
} from '../domain/progress';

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
  return computeProgress(finishedSessions(), todayLocal());
}

export interface SessionAward { xp: number; multiplier: number; level: number; leveledUp: boolean }

export function getSessionAward(sessionId: number): SessionAward | null {
  const sessions = finishedSessions();
  const award = sessionAward(sessions, sessionId);
  if (!award) return null;
  const { totalXp } = computeProgress(sessions, todayLocal());
  const level = levelForXp(totalXp);
  return { ...award, level, leveledUp: level > levelForXp(totalXp - award.xp) };
}
