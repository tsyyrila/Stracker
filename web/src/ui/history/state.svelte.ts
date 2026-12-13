// Open years live outside the component so they survive a trip to a session and back.
export const historyView = $state<{ openYears: number[] }>({ openYears: [] });

export function toggleYear(year: number): void {
  const open = historyView.openYears;
  historyView.openYears = open.includes(year) ? open.filter((y) => y !== year) : [...open, year];
}
