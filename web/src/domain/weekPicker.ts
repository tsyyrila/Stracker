import { formatLocalDate } from './dates';

// Date pickers deal in UTC midnight millis; the phone's zone would shift the day by one.
export function toPickerMillis(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromPickerMillis(millis: number): string {
  const d = new Date(millis);
  return formatLocalDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function clampToToday(date: string, today: string): string {
  return date > today ? today : date;
}

export function isSelectable(millis: number, today: string): boolean {
  return fromPickerMillis(millis) <= today;
}
