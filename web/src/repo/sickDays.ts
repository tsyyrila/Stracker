import { getDb } from '../db/connection';
import { parseLocalDate, todayLocal } from '../domain/dates';

/** Every marked sick day, oldest first. */
export function listSickDays(): string[] {
  return getDb().all<{ local_date: string }>('SELECT local_date FROM sick_day ORDER BY local_date').map((r) => r.local_date);
}

/** Marks or clears a sick day; a day after today cannot be marked. */
export function setSickDay(date: string, sick: boolean): void {
  if (parseLocalDate(date) !== date) throw new Error(`Invalid date "${date}"`);
  const db = getDb();
  if (!sick) {
    db.run('DELETE FROM sick_day WHERE local_date = ?', [date]);
    return;
  }
  if (date > todayLocal()) throw new Error('A sick day cannot be in the future');
  db.run('INSERT OR IGNORE INTO sick_day (local_date) VALUES (?)', [date]);
}
