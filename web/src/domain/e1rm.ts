import type { E1rmFormulaId } from '../db/types';

export interface E1rmFormula {
  id: E1rmFormulaId;
  estimate(weightKg: number, reps: number): number;
}

export const Epley: E1rmFormula = {
  id: 'EPLEY',
  estimate: (weightKg, reps) => (reps <= 1 ? weightKg : weightKg * (1 + reps / 30)),
};

export function e1rmFormulaOf(id: E1rmFormulaId): E1rmFormula {
  switch (id) {
    case 'EPLEY':
      return Epley;
  }
}

export interface E1rmSetInput {
  sessionId: number;
  date: string;
  weightKg: number | null;
  reps: number | null;
  warmup: boolean;
  completed?: boolean;
}

// weightKg and reps describe the set that produced e1rmKg.
export interface E1rmPoint {
  sessionId: number;
  date: string;
  e1rmKg: number;
  weightKg: number;
  reps: number;
}

export const MAX_E1RM_REPS = 12;

// One point per session with that session's best estimate, ordered by date.
export function e1rmPoints(sets: E1rmSetInput[], formula: E1rmFormula): E1rmPoint[] {
  const bySession = new Map<number, { date: string; best: { weightKg: number; reps: number; e1rm: number } }>();
  for (const s of sets) {
    const weightKg = s.weightKg ?? 0;
    const reps = s.reps ?? 0;
    if (!(s.completed ?? true) || s.warmup || reps < 1 || reps > MAX_E1RM_REPS || weightKg <= 0) continue;
    const e1rm = formula.estimate(weightKg, reps);
    const entry = bySession.get(s.sessionId);
    if (!entry) bySession.set(s.sessionId, { date: s.date, best: { weightKg, reps, e1rm } });
    else if (e1rm > entry.best.e1rm) entry.best = { weightKg, reps, e1rm };
  }
  return [...bySession].map(([sessionId, { date, best }]) => ({
    sessionId, date, e1rmKg: best.e1rm, weightKg: best.weightKg, reps: best.reps,
  })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.sessionId - b.sessionId));
}

export function bestE1rm(sets: E1rmSetInput[], formula: E1rmFormula): number | null {
  const points = e1rmPoints(sets, formula);
  return points.length === 0 ? null : Math.max(...points.map((p) => p.e1rmKg));
}
