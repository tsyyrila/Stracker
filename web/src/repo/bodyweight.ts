import { getDb } from '../db/connection';
import type { BodyweightEntry } from '../db/types';
import { parseLocalDate } from '../domain/dates';

interface BodyweightDbRow {
  id: number;
  local_date: string;
  measured_at: number;
  weight_kg: number;
  note: string | null;
}

const toEntry = (r: BodyweightDbRow): BodyweightEntry => ({
  id: r.id,
  localDate: r.local_date,
  measuredAt: r.measured_at,
  weightKg: r.weight_kg,
  note: r.note,
});

function checked(date: string, weightKg: number): void {
  if (parseLocalDate(date) === null) throw new Error(`Invalid date "${date}"`);
  if (!Number.isFinite(weightKg) || weightKg <= 0) throw new Error('The weight must be greater than zero');
}

export function listBodyweight(): BodyweightEntry[] {
  return getDb().all<BodyweightDbRow>('SELECT * FROM bodyweight_entry ORDER BY local_date').map(toEntry);
}

/** One entry per calendar day: logging again on a day replaces that day's value. */
export function logBodyweight(date: string, weightKg: number, note: string | null = null): number {
  checked(date, weightKg);
  const db = getDb();
  return db.tx(() => {
    const now = Date.now();
    const existing = db.get<{ id: number }>('SELECT id FROM bodyweight_entry WHERE local_date = ?', [date]);
    if (existing) {
      db.run('UPDATE bodyweight_entry SET weight_kg = ?, measured_at = ?, note = ? WHERE id = ?', [
        weightKg,
        now,
        note,
        existing.id,
      ]);
      return existing.id;
    }
    return db.run('INSERT INTO bodyweight_entry (local_date, measured_at, weight_kg, note) VALUES (?, ?, ?, ?)', [
      date,
      now,
      weightKg,
      note,
    ]).lastInsertRowid;
  });
}

/** Changes the weight and day of an entry; another entry already on the new day is replaced. */
export function editBodyweight(id: number, date: string, weightKg: number): void {
  checked(date, weightKg);
  const db = getDb();
  db.tx(() => {
    const entry = db.get<BodyweightDbRow>('SELECT * FROM bodyweight_entry WHERE id = ?', [id]);
    if (!entry) return;
    if (entry.local_date !== date) db.run('DELETE FROM bodyweight_entry WHERE local_date = ?', [date]);
    db.run('UPDATE bodyweight_entry SET local_date = ?, weight_kg = ? WHERE id = ?', [date, weightKg, id]);
  });
}

export function deleteBodyweight(id: number): void {
  getDb().run('DELETE FROM bodyweight_entry WHERE id = ?', [id]);
}
