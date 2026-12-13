import { useEffect, useState, type DependencyList } from 'react';
import { onTablesWritten } from '../../db/client';
import type { TableName } from '../../db/types';

/**
 * Runs `load` on mount, when `deps` change, and whenever a call writes one of `tables`.
 * Returns undefined until the first result, then keeps the latest one while a reload is in flight,
 * so give the screen a `key` when `deps` identify a different record. A reply that a newer load
 * has overtaken is dropped.
 */
export function useLiveQuery<T>(
  tables: readonly TableName[],
  load: () => Promise<T>,
  deps: DependencyList,
): T | undefined {
  const [result, setResult] = useState<T>();

  useEffect(() => {
    let latestLoad = 0;
    const reload = () => {
      const thisLoad = ++latestLoad;
      load().then(
        (value) => {
          if (thisLoad === latestLoad) setResult(value);
        },
        (error: unknown) => {
          if (thisLoad === latestLoad) console.error('useLiveQuery load failed', error);
        },
      );
    };

    reload();
    const stopListening = onTablesWritten((written) => {
      if (written.some((table) => tables.includes(table))) reload();
    });
    return () => {
      latestLoad++;
      stopListening();
    };
    // `tables` and `load` are re-read whenever the caller's `deps` change, which is the contract of this hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return result;
}
