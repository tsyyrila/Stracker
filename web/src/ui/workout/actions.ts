/** Runs a repository call without awaiting it; failures go to the console. */
export function act(call: Promise<unknown>): void {
  call.catch((e) => console.error(e));
}

/** Commits a focused field before an action that reads the stored values (iOS keeps focus on button taps). */
export function commitFocused(): void {
  const el = document.activeElement;
  if (el instanceof HTMLElement && el !== document.body) el.blur();
}
