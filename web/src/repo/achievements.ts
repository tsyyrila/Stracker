import { getDb } from '../db/connection';
import {
  evaluateAchievements, LIFTS, newlyUnlocked, type Achievement, type Lift, type LiftAchievements,
} from '../domain/achievements';

const LIFT_BY_NAME = new Map(LIFTS.map((l) => [l.name.toLowerCase(), l.lift]));

/** Every finished session's heaviest completed set of the big three, oldest first. Warmups count: the bar was lifted. */
function liftSessions() {
  return getDb()
    .all<{ name: string; session_id: number; local_date: string; weight_kg: number }>(
      `SELECT LOWER(x.name) AS name, w.id AS session_id, w.local_date, MAX(s.weight_kg) AS weight_kg
         FROM set_entry s
         JOIN session_exercise se ON se.id = s.session_exercise_id
         JOIN workout_session w ON w.id = se.session_id
         JOIN exercise x ON x.id = se.exercise_id
        WHERE w.finished_at IS NOT NULL AND s.is_completed = 1 AND s.reps >= 1 AND s.weight_kg IS NOT NULL
          AND LOWER(x.name) IN (${LIFTS.map(() => '?').join(', ')})
        GROUP BY x.id, w.id
        ORDER BY w.local_date, w.started_at, w.id`,
      LIFTS.map((l) => l.name.toLowerCase()),
    )
    .map((r) => ({
      lift: LIFT_BY_NAME.get(r.name) as Lift, sessionId: r.session_id, localDate: r.local_date, weightKg: r.weight_kg,
    }));
}

/** Derived from history every time, so edits, imports and backup restores never leave them stale. */
export function getAchievements(): LiftAchievements[] {
  return evaluateAchievements(liftSessions());
}

/** What finishing the session unlocked that was locked before it. */
export function getNewAchievements(sessionId: number): Achievement[] {
  return newlyUnlocked(liftSessions(), sessionId);
}
