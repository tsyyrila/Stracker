/**
 * A week title that starts with its own number ("Week 3 – Peak", as the bundled programs name theirs) follows the
 * week when it is renumbered; any other title is returned unchanged.
 */
export function renumberWeekTitle(title: string, from: number, to: number): string {
  return title.replace(new RegExp(`^Week ${from}(?!\\d)`), `Week ${to}`);
}
