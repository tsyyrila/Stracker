/// <reference lib="webworker" />
import { createDb, type TrackedDb } from './sqlite';
import { loadSqlite3, setDb } from './connection';
import { prepareDb } from './bootstrap';
import { dispatch } from './dispatch';
import type { RpcReply, RpcRequest, WorkerStatus } from './rpc';

const DB_FILE = '/stracker.db';

async function open(): Promise<TrackedDb> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) {
    throw new Error('This browser cannot store data offline. Use Safari 16.4+ or Chrome.');
  }
  const sqlite3 = await loadSqlite3();
  let pool;
  try {
    pool = await sqlite3.installOpfsSAHPoolVfs({});
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    throw new Error(
      `Cannot open offline storage (${reason}). If Stracker is open in another tab, close it; otherwise use Safari 16.4+ or Chrome.`,
    );
  }
  const db = createDb(new pool.OpfsSAHPoolDb(DB_FILE));
  prepareDb(db);
  db.takeWrittenTables();
  setDb(db);
  return db;
}

const post = (message: RpcReply | WorkerStatus) => self.postMessage(message);

const opened = open();
opened.then(
  () => post({ type: 'ready' }),
  (e) => post({ type: 'init-error', error: e instanceof Error ? e.message : String(e) }),
);

// One call at a time, in arrival order, so written-table tracking never mixes two calls.
let queue: Promise<void> = Promise.resolve();

self.onmessage = (event: MessageEvent<RpcRequest>) => {
  const { id, module, fn, args } = event.data;
  queue = queue.then(async () => {
    let db: TrackedDb;
    try {
      db = await opened;
    } catch (e) {
      post({ id, ok: false, error: e instanceof Error ? e.message : String(e), tables: [] });
      return;
    }
    const r = await dispatch(db, module, fn, args);
    post(
      r.ok
        ? { id, ok: true, result: r.result, tables: r.tables }
        : { id, ok: false, error: r.error ?? 'Unknown error', tables: r.tables },
    );
  });
};
