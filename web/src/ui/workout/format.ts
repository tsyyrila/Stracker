import type { SetEntry, WeightUnit } from '../../db/types';
import { dayOfWeek } from '../../domain/dates';
import { formatNumber, formatVolume, formatWeightWithUnit, roundToStep } from '../../domain/units';
import type { PreviewExercise, SessionDetail } from '../../repo/sessions';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d, day: DAYS[dayOfWeek(date)], month: MONTHS[m - 1] };
}

/** "Tue 8 Dec" */
export function shortDate(date: string): string {
  const p = parts(date);
  return `${p.day} ${p.d} ${p.month}`;
}

/** "08 Dec Tue", fixed width so list dates line up. */
export function rowDate(date: string): string {
  const p = parts(date);
  return `${String(p.d).padStart(2, '0')} ${p.month} ${p.day}`;
}

/** "Tue 8 Dec 2026" */
export function fullDate(date: string): string {
  return `${shortDate(date)} ${parts(date).y}`;
}

export function narrowWeekday(date: string): string {
  return 'SMTWTFS'[dayOfWeek(date)];
}

export function clockTime(epochMs: number): string {
  const d = new Date(epochMs);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// CSV imports carry no real times (start and finish coincide), so under a minute counts as no duration.
export function minutesBetween(startedAt: number, finishedAt: number | null): number | null {
  if (finishedAt === null) return null;
  const minutes = Math.floor((finishedAt - startedAt) / 60_000);
  return minutes >= 1 ? minutes : null;
}

export function formatMinutes(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

export function elapsedText(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export const setsLabel = (n: number) => (n === 1 ? '1 set' : `${n} sets`);

function workSets(detail: SessionDetail): SetEntry[] {
  return detail.exercises.flatMap((e) => e.sets).filter((s) => s.isCompleted && !s.isWarmup);
}

export function sessionStats(detail: SessionDetail) {
  const sets = workSets(detail);
  return {
    sets: sets.length,
    volumeKg: sets.reduce((sum, s) => sum + (s.weightKg ?? 0) * s.reps, 0),
    minutes: minutesBetween(detail.session.startedAt, detail.session.finishedAt),
  };
}

export function formatPrevious(set: SetEntry, unit: WeightUnit): string {
  const load = set.weightKg !== null ? `${formatWeightWithUnit(set.weightKg, unit)} × ${set.reps}` : `${set.reps} reps`;
  return set.rpe !== null ? `${load} · RPE ${formatNumber(set.rpe)}` : load;
}

// "3 × 5 @ 75% · 97.5 kg" when every set is the same, otherwise the sets one by one.
export function previewSummary(ex: PreviewExercise, unit: WeightUnit): string {
  const sets = ex.sets;
  if (sets.length === 0) return 'No sets';
  const usesPercent = ex.type === 'COMPOUND' && sets.some((s) => s.percentOf1rm !== null);
  const one = (reps: number, pct: number | null) => (usesPercent && pct !== null ? `${reps} @ ${formatNumber(pct)}%` : `${reps}`);
  const first = sets[0];
  const uniform = sets.every((s) => s.reps === first.reps && (!usesPercent || s.percentOf1rm === first.percentOf1rm));
  if (!uniform) return sets.map((s) => one(s.reps, s.percentOf1rm)).join(', ');
  const weight =
    usesPercent && ex.oneRmKg !== null && first.percentOf1rm !== null
      ? ' · ' + formatWeightWithUnit(roundToStep((ex.oneRmKg * first.percentOf1rm) / 100, unit), unit)
      : '';
  return `${sets.length} × ${one(first.reps, first.percentOf1rm)}${weight}`;
}

// "Last Upper A · Tue 8 Dec · 52 min · 9.8 t"; duration left out under a minute, volume when nothing was lifted.
export function lastSessionLine(
  templateName: string,
  s: { localDate: string; startedAt: number; finishedAt: number; volumeKg: number },
  unit: WeightUnit,
): string {
  const parts = [`Last ${templateName}`, shortDate(s.localDate)];
  const minutes = minutesBetween(s.startedAt, s.finishedAt);
  if (minutes !== null) parts.push(formatMinutes(minutes));
  if (s.volumeKg > 0) parts.push(formatVolume(s.volumeKg, unit));
  return parts.join(' · ');
}

/** Runs a repository call without awaiting it; failures go to the console. */
export function act(call: Promise<unknown>): void {
  call.catch((e) => console.error(e));
}

/** Commits a focused field before an action that reads the stored values (iOS keeps focus on button taps). */
export function commitFocused(): void {
  const el = document.activeElement;
  if (el instanceof HTMLElement && el !== document.body) el.blur();
}
