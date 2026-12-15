import type { Achievement } from '../../domain/achievements';
import type { Milestone } from '../../domain/milestones';
import type { Reward } from '../../domain/rewards';
import { createStore, useStore } from '../hooks/useStore';

export type Celebration =
  | { kind: 'achievement'; achievement: Achievement; level: number; leveledUp: boolean }
  | { kind: 'milestone'; milestone: Milestone; level: number; leveledUp: boolean }
  | { kind: 'level'; level: number; rewards: Reward[] };

const queue = createStore<readonly Celebration[]>([]);

/** Queues one card per item; each closes with a tap. */
export function celebrate(items: Celebration[]): void {
  if (items.length > 0) queue.set([...queue.get(), ...items]);
}

export function closeCelebration(): void {
  queue.set(queue.get().slice(1));
}

export function useCelebration(): Celebration | null {
  return useStore(queue)[0] ?? null;
}
