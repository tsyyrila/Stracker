import { createStore } from '../hooks/useStore';

// Open years live outside the component so they survive a trip to a session and back.
export const openYears = createStore<number[]>([]);

export function toggleYear(year: number): void {
  const open = openYears.get();
  openYears.set(open.includes(year) ? open.filter((y) => y !== year) : [...open, year]);
}
