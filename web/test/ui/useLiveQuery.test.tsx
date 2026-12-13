// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TableName } from '../../src/db/types';

type Listener = (tables: readonly TableName[]) => void;
const listeners = new Set<Listener>();

vi.mock('../../src/db/client', () => ({
  onTablesWritten: (listener: Listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
}));

const { useLiveQuery } = await import('../../src/ui/hooks/useLiveQuery');

function writeTables(...tables: TableName[]): void {
  act(() => listeners.forEach((listener) => listener(tables)));
}

beforeEach(() => listeners.clear());

describe('useLiveQuery', () => {
  it('loads on mount and reloads when a watched table is written', async () => {
    let value = 1;
    const load = vi.fn(async () => value);
    const { result } = renderHook(() => useLiveQuery(['setting'], load, []));
    await waitFor(() => expect(result.current).toBe(1));

    value = 2;
    writeTables('setting');
    await waitFor(() => expect(result.current).toBe(2));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('ignores writes to other tables', async () => {
    const load = vi.fn(async () => 1);
    const { result } = renderHook(() => useLiveQuery(['setting'], load, []));
    await waitFor(() => expect(result.current).toBe(1));

    writeTables('set_entry');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('drops a reply that a newer load has overtaken', async () => {
    const resolvers: ((value: string) => void)[] = [];
    const load = () => new Promise<string>((resolve) => resolvers.push(resolve));
    const { result } = renderHook(() => useLiveQuery(['setting'], load, []));

    writeTables('setting');
    expect(resolvers).toHaveLength(2);
    await act(async () => resolvers[1]('new'));
    await act(async () => resolvers[0]('old'));
    expect(result.current).toBe('new');
  });

  it('stops listening on unmount', () => {
    const { unmount } = renderHook(() => useLiveQuery(['setting'], async () => 1, []));
    expect(listeners.size).toBe(1);
    unmount();
    expect(listeners.size).toBe(0);
  });
});
