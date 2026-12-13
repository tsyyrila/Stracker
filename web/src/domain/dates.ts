import type { WeekStart } from '../db/types';

const WEEKDAY_INDEX: Record<WeekStart, number> = {
  SUNDAY: 0, MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6,
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

// Calendar arithmetic runs in UTC so daylight-saving changes never shift a date.
function toUtc(date: string): Date {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`Invalid date "${date}"`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function fromUtc(d: Date): string {
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function makeDate(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return fromUtc(d);
}

export function parseLocalDate(text: string): string | null {
  const m = DATE_RE.exec(text);
  return m ? makeDate(Number(m[1]), Number(m[2]), Number(m[3])) : null;
}

export function formatLocalDate(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayLocal(now: Date = new Date()): string {
  return formatLocalDate(now);
}

export function addDays(date: string, days: number): string {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

export function addWeeks(date: string, weeks: number): string {
  return addDays(date, weeks * 7);
}

// Clamps to the end of a shorter month, like java.time.LocalDate.plusMonths.
export function addMonths(date: string, months: number): string {
  const d = toUtc(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return fromUtc(d);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

// 0 = Sunday .. 6 = Saturday
export function dayOfWeek(date: string): number {
  return toUtc(date).getUTCDay();
}

export function startOfWeek(date: string, weekStart: WeekStart): string {
  const back = (dayOfWeek(date) - WEEKDAY_INDEX[weekStart] + 7) % 7;
  return addDays(date, -back);
}

export function localDateOfInstant(epochMs: number): string {
  return formatLocalDate(new Date(epochMs));
}
