import type { Achievement } from '../../domain/achievements';
import { createStore, useStore } from '../hooks/useStore';

export interface Celebration { achievement: Achievement; level: number; leveledUp: boolean }

const queue = createStore<readonly Celebration[]>([]);

/** Queues one card per achievement; each closes with a tap. */
export function celebrate(items: Celebration[]): void {
  if (items.length > 0) queue.set([...queue.get(), ...items]);
}

export function closeCelebration(): void {
  queue.set(queue.get().slice(1));
}

export function useCelebration(): Celebration | null {
  return useStore(queue)[0] ?? null;
}
