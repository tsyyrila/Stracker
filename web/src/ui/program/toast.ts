import { writable } from 'svelte/store';

export const toast = writable<string | null>(null);

export function showToast(text: string): void {
  toast.set(text);
}

/** Runs a repository call and shows its error message instead of throwing. */
export async function attempt<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch (e) {
    toast.set(e instanceof Error ? e.message : String(e));
    return undefined;
  }
}
