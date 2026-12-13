import { readable, type Readable } from 'svelte/store';
import type { TableName } from './types';

export function createLiveQueryHub() {
  const subscribers = new Set<{ tables: ReadonlySet<TableName>; fire: () => void }>();

  function notify(written: readonly TableName[]): void {
    if (written.length === 0) return;
    for (const s of [...subscribers]) {
      if (written.some((t) => s.tables.has(t))) s.fire();
    }
  }

  function liveQuery<T>(tables: TableName[], load: () => Promise<T>): Readable<T | undefined> {
    return readable<T | undefined>(undefined, (set) => {
      let latest = 0;
      const run = () => {
        const mine = ++latest;
        load().then(
          (value) => {
            if (mine === latest) set(value);
          },
          (e) => {
            if (mine === latest) console.error('liveQuery load failed', e);
          },
        );
      };
      const entry = { tables: new Set(tables), fire: run };
      subscribers.add(entry);
      run();
      return () => {
        subscribers.delete(entry);
        latest++;
      };
    });
  }

  return { notify, liveQuery };
}
