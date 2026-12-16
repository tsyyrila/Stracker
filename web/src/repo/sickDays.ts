import { getDb } from '../db/connection';
import { parseLocalDate } from '../domain/dates';

/** Every marked sick day, oldest first. */
export function listSickDays(): string[] {
  return getDb().all<{ local_date: string }>('SELECT local_date FROM sick_day ORDER BY local_date').map((r) => r.local_date);
}

/** Marks or clears a sick day, past or future; a day with a finished workout cannot be marked. */
export function setSickDay(date: string, sick: boolean): void {
  if (parseLocalDate(date) !== date) throw new Error(`Invalid date "${date}"`);
  const db = getDb();
  if (!sick) {
    db.run('DELETE FROM sick_day WHERE local_date = ?', [date]);
    return;
  }
  if (db.get('SELECT 1 FROM workout_session WHERE local_date = ? AND finished_at IS NOT NULL', [date])) {
    throw new Error('That day has a workout');
  }
  db.run('INSERT OR IGNORE INTO sick_day (local_date) VALUES (?)', [date]);
}
