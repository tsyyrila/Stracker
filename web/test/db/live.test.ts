import { get } from 'svelte/store';
import { describe, expect, it, vi } from 'vitest';
import { createLiveQueryHub } from '../../src/db/live';

const flush = () => new Promise((r) => setTimeout(r, 0));

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('liveQuery', () => {
  it('loads on first subscribe and reloads only for matching tables', async () => {
    const hub = createLiveQueryHub();
    let n = 0;
    const load = vi.fn(async () => ++n);
    const store = hub.liveQuery(['exercise'], load);
    const seen: (number | undefined)[] = [];
    const unsub = store.subscribe((v) => seen.push(v));
    await flush();
    expect(seen).toEqual([undefined, 1]);
    hub.notify(['bodyweight_entry']);
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    hub.notify(['bodyweight_entry', 'exercise']);
    await flush();
    expect(seen).toEqual([undefined, 1, 2]);
    unsub();
  });

  it('does not load again for a second subscriber and stops listening after the last one leaves', async () => {
    const hub = createLiveQueryHub();
    const load = vi.fn(async () => 1);
    const store = hub.liveQuery(['setting'], load);
    const a = store.subscribe(() => {});
    const b = store.subscribe(() => {});
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    a();
    hub.notify(['setting']);
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    b();
    hub.notify(['setting']);
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('drops a stale response that arrives after a newer load', async () => {
    const hub = createLiveQueryHub();
    const first = deferred<string>();
    const second = deferred<string>();
    const loads = [first, second];
    const store = hub.liveQuery(['exercise'], () => loads.shift()!.promise);
    const unsub = store.subscribe(() => {});
    hub.notify(['exercise']);
    second.resolve('new');
    await flush();
    first.resolve('old');
    await flush();
    expect(get(store)).toBe('new');
    unsub();
  });

  it('ignores a load that finishes after the last subscriber left', async () => {
    const hub = createLiveQueryHub();
    const pending = deferred<string>();
    const store = hub.liveQuery(['exercise'], () => pending.promise);
    const values: (string | undefined)[] = [];
    store.subscribe((v) => values.push(v))();
    pending.resolve('late');
    await flush();
    expect(values).toEqual([undefined]);
  });
});
