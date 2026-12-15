import { getDb } from '../db/connection';
import {
  evaluateMilestones, newlyUnlockedMilestones, type Milestone, type MilestoneRow, type MilestoneSession,
} from '../domain/milestones';

/** Finished sessions with at least one working set, oldest first. */
export function milestoneSessions(): MilestoneSession[] {
  return getDb()
    .all<{ id: number; local_date: string; work_sets: number; tonnage_kg: number }>(
      `SELECT w.id, w.local_date, COUNT(*) AS work_sets, COALESCE(SUM(s.weight_kg * s.reps), 0) AS tonnage_kg
         FROM set_entry s
         JOIN session_exercise x ON x.id = s.session_exercise_id
         JOIN workout_session w ON w.id = x.session_id
        WHERE w.finished_at IS NOT NULL AND s.is_completed = 1 AND s.is_warmup = 0
        GROUP BY w.id
        ORDER BY w.local_date, w.started_at, w.id`,
    )
    .map((r) => ({ id: r.id, localDate: r.local_date, workSets: r.work_sets, tonnageKg: r.tonnage_kg }));
}

/** Derived from history every time, so edits, imports and backup restores never leave them stale. */
export function getMilestones(): MilestoneRow[] {
  return evaluateMilestones(milestoneSessions());
}

/** What finishing the session unlocked that was locked before it. */
export function getNewMilestones(sessionId: number): Milestone[] {
  return newlyUnlockedMilestones(milestoneSessions(), sessionId);
}
