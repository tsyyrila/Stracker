import type { TableName } from './types';

export type TablesWrittenListener = (tables: readonly TableName[]) => void;

export interface TableEvents {
  /** Returns a function that removes the listener. */
  subscribe(listener: TablesWrittenListener): () => void;
  notify(tables: readonly TableName[]): void;
}

export function createTableEvents(): TableEvents {
  const listeners = new Set<TablesWrittenListener>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    notify(tables) {
      if (tables.length === 0) return;
      // Copy first: a listener may unsubscribe while we iterate.
      for (const listener of [...listeners]) listener(tables);
    },
  };
}
