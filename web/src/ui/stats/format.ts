import { daysBetween } from '../../domain/dates';

const EPOCH = '1970-01-01';

function local(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function parts(date: string, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat('en-GB', options).formatToParts(local(date))) out[p.type] = p.value;
  return out;
}

/** "Mon 7 Dec 2026" */
export function formatDay(date: string): string {
  const p = parts(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return `${p.weekday} ${p.day} ${p.month} ${p.year}`;
}

/** "07 Dec 2026" */
export function formatRowDate(date: string): string {
  const p = parts(date, { day: '2-digit', month: 'short', year: 'numeric' });
  return `${p.day} ${p.month} ${p.year}`;
}

/** "7 Dec" */
export function formatShort(date: string): string {
  const p = parts(date, { day: 'numeric', month: 'short' });
  return `${p.day} ${p.month}`;
}

export function monthTitle(year: number, month: number): string {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}

export const epochDay = (date: string): number => daysBetween(EPOCH, date);

export function dateOfEpochDay(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}
