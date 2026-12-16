import { getDb } from '../db/connection';
import { parseCsv, type CsvParseResult, type CsvRejectedRow, type CsvSession } from '../domain/csvParser';
import { guessExerciseType } from '../domain/exerciseType';
import { listExercises } from './library';

/** Lowercase name of an exercise in the file that matches none in the library, to the chosen exercise id; null creates one. */
export type CsvMapping = Record<string, number | null>;

export interface CsvPreview {
  from: string | null;
  to: string | null;
  sessionsToAdd: number;
  duplicates: number;
  withoutSets: number;
  setCount: number;
}

export interface CsvPlanView {
  rejected: CsvRejectedRow[];
  /** Exercise names in the file with no library match, in file order. */
  unmatched: string[];
  exercises: { id: number; name: string; archived: boolean }[];
  preview: CsvPreview;
}

interface Plan {
  parsed: CsvParseResult;
  matched: Map<string, number>;
  unmatched: string[];
  existing: Map<string, Set<string>>;
}

// Grams, so kg values converted from lb compare equal after a round trip.
const setKey = (exerciseId: number, weightKg: number | null, reps: number) =>
  `${exerciseId}:${weightKg === null ? '' : Math.round(weightKg * 1000)}:${reps}`;

function buildPlan(text: string): Plan {
  const parsed = parseCsv(text);
  const exercises = listExercises(true);
  const matched = new Map(exercises.map((e) => [e.name.toLowerCase(), e.id]));
  const seen = new Set<string>();
  const unmatched: string[] = [];
  for (const session of parsed.sessions) {
    for (const ex of session.exercises) {
      const key = ex.name.toLowerCase();
      if (matched.has(key) || seen.has(key)) continue;
      seen.add(key);
      unmatched.push(ex.name);
    }
  }
  return { parsed, matched, unmatched, existing: existingSessions(parsed.sessions.map((s) => s.date)) };
}

// Finished sessions in the file's date span, per date as the sets of each session in order.
function existingSessions(dates: string[]): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  if (dates.length === 0) return result;
  const from = dates.reduce((a, b) => (a < b ? a : b));
  const to = dates.reduce((a, b) => (a > b ? a : b));
  const rows = getDb().all<{ id: number; local_date: string; exercise_id: number; weight_kg: number | null; reps: number }>(
    'SELECT s.id, s.local_date, se.exercise_id, e.weight_kg, e.reps FROM workout_session s ' +
      'JOIN session_exercise se ON se.session_id = s.id JOIN set_entry e ON e.session_exercise_id = se.id ' +
      'WHERE s.finished_at IS NOT NULL AND s.local_date BETWEEN ? AND ? ORDER BY s.id, se.position, e.position',
    [from, to],
  );
  const bySession = new Map<number, { date: string; keys: string[] }>();
  for (const r of rows) {
    const entry = bySession.get(r.id) ?? { date: r.local_date, keys: [] };
    entry.keys.push(setKey(r.exercise_id, r.weight_kg, r.reps));
    bySession.set(r.id, entry);
  }
  for (const { date, keys } of bySession.values()) {
    const set = result.get(date) ?? new Set<string>();
    set.add(keys.join('|'));
    result.set(date, set);
  }
  return result;
}

const mapped = (mapping: CsvMapping, key: string): number | null => (Object.hasOwn(mapping, key) ? mapping[key] : null);

const exerciseId = (plan: Plan, name: string, mapping: CsvMapping): number | null => {
  const key = name.toLowerCase();
  return plan.matched.get(key) ?? mapped(mapping, key);
};

function isDuplicate(plan: Plan, session: CsvSession, mapping: CsvMapping): boolean {
  const candidates = plan.existing.get(session.date);
  if (!candidates) return false;
  const keys: string[] = [];
  for (const ex of session.exercises) {
    const id = exerciseId(plan, ex.name, mapping);
    if (id === null) return false;
    for (const s of ex.sets) keys.push(setKey(id, s.weightKg, s.reps));
  }
  return candidates.has(keys.join('|'));
}

function preview(plan: Plan, mapping: CsvMapping): CsvPreview {
  const sessions = plan.parsed.sessions;
  const withSets = sessions.filter((s) => s.exercises.length > 0);
  const toAdd = withSets.filter((s) => !isDuplicate(plan, s, mapping));
  const dates = sessions.map((s) => s.date).sort();
  return {
    from: dates[0] ?? null,
    to: dates[dates.length - 1] ?? null,
    sessionsToAdd: toAdd.length,
    duplicates: withSets.length - toAdd.length,
    withoutSets: sessions.length - withSets.length,
    setCount: toAdd.reduce((n, s) => n + s.exercises.reduce((m, e) => m + e.sets.length, 0), 0),
  };
}

/** Parses the file and loads what matching needs; nothing is written. */
export function readCsv(text: string): CsvPlanView {
  const plan = buildPlan(text);
  return {
    rejected: plan.parsed.rejected,
    unmatched: plan.unmatched,
    exercises: listExercises(true).map((e) => ({ id: e.id, name: e.name, archived: e.archived })),
    preview: preview(plan, {}),
  };
}

export function previewCsv(text: string, mapping: CsvMapping): CsvPreview {
  return preview(buildPlan(text), mapping);
}

/** Imports the non-duplicate sessions as finished sessions in one transaction; returns how many were added. */
export function importCsv(text: string, mapping: CsvMapping): number {
  const plan = buildPlan(text);
  const sessions = plan.parsed.sessions.filter((s) => s.exercises.length > 0 && !isDuplicate(plan, s, mapping));
  const db = getDb();
  db.tx(() => {
    const created = new Map<string, number>();
    for (const name of plan.unmatched) {
      const key = name.toLowerCase();
      if (mapped(mapping, key) !== null) continue;
      created.set(
        key,
        db.run('INSERT INTO exercise (name, notes, one_rm_kg, archived, type) VALUES (?, ?, NULL, 0, ?)', [
          name,
          '',
          guessExerciseType(name),
        ]).lastInsertRowid,
      );
    }
    for (const session of sessions) {
      const [y, m, d] = session.date.split('-').map(Number);
      const at = new Date(y, m - 1, d, 12).getTime();
      const sessionId = db.run(
        'INSERT INTO workout_session (template_id, started_at, finished_at, local_date, notes, title) VALUES (NULL, ?, ?, ?, ?, ?)',
        [at, at, session.date, session.notes, session.workout || null],
      ).lastInsertRowid;
      session.exercises.forEach((ex, position) => {
        const id = exerciseId(plan, ex.name, mapping) ?? created.get(ex.name.toLowerCase())!;
        const sessionExerciseId = db.run(
          'INSERT INTO session_exercise (session_id, exercise_id, position, rest_seconds) VALUES (?, ?, ?, NULL)',
          [sessionId, id, position],
        ).lastInsertRowid;
        ex.sets.forEach((set, i) => {
          db.run(
            'INSERT INTO set_entry (session_exercise_id, position, weight_kg, reps, rpe, is_warmup, is_completed) ' +
              'VALUES (?, ?, ?, ?, ?, ?, 1)',
            [sessionExerciseId, i, set.weightKg, set.reps, set.rpe, set.isWarmup],
          );
        });
      });
    }
  });
  return sessions.length;
}
