import { createStore, useStore } from '../hooks/useStore';

const toastStore = createStore<string | null>(null);

export function showToast(message: string): void {
  toastStore.set(message);
}

export function dismissToast(): void {
  toastStore.set(null);
}

export function useToast(): string | null {
  return useStore(toastStore);
}

/** Runs a repository call and shows its error message instead of throwing. */
export async function attempt<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch (e) {
    showToast(e instanceof Error ? e.message : String(e));
    return undefined;
  }
}
