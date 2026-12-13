import { createLiveQueryHub } from './live';
import type { RepoApi } from './repos';
import type { RpcRequest, WorkerMessage } from './rpc';

interface Pending {
  resolve(value: unknown): void;
  reject(reason: Error): void;
}

const hub = createLiveQueryHub();
export const liveQuery = hub.liveQuery;

const pending = new Map<number, Pending>();
let nextId = 1;
let settleReady: { resolve(): void; reject(reason: Error): void };

export const ready: Promise<void> = new Promise((resolve, reject) => {
  settleReady = { resolve, reject };
});
ready.catch(() => {});

let worker: Worker | undefined;
let failure: Error | undefined;

function fail(error: Error): void {
  failure ??= error;
  settleReady.reject(error);
  for (const p of pending.values()) p.reject(error);
  pending.clear();
}

if (typeof Worker === 'undefined') {
  fail(new Error('This browser cannot store data offline. Use Safari 16.4+ or Chrome.'));
} else {
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
    const m = event.data;
    if ('type' in m) {
      if (m.type === 'ready') settleReady.resolve();
      else fail(new Error(m.error));
      return;
    }
    const p = pending.get(m.id);
    pending.delete(m.id);
    hub.notify(m.tables);
    if (!p) return;
    if (m.ok) p.resolve(m.result);
    else p.reject(new Error(m.error));
  };
  worker.onerror = (event) => fail(new Error(`The database worker failed: ${event.message || 'unknown error'}`));
  navigator.storage?.persist?.().catch(() => {});
}

function call(module: string, fn: string, args: unknown[]): Promise<unknown> {
  if (failure) return Promise.reject(failure);
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    const request: RpcRequest = { id, module, fn, args };
    try {
      worker!.postMessage(request);
    } catch (e) {
      pending.delete(id);
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

export const api = new Proxy({} as RepoApi, {
  get(_, module) {
    if (typeof module !== 'string') return undefined;
    return new Proxy(
      {},
      {
        get(_, fn) {
          if (typeof fn !== 'string' || fn === 'then') return undefined;
          return (...args: unknown[]) => call(module, fn, args);
        },
      },
    );
  },
});
