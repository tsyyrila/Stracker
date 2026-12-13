/// <reference lib="webworker" />
import { createDb, type TrackedDb } from './sqlite';
import { loadSqlite3, setDb } from './connection';
import { prepareDb } from './bootstrap';
import { dispatch } from './dispatch';
import { UNSUPPORTED_BROWSER_MESSAGE, type RpcReply, type RpcRequest, type WorkerStatus } from './rpc';

const DB_FILE = '/stracker.db';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function installOfflineStorage() {
  const sqlite3 = await loadSqlite3();
  try {
    return await sqlite3.installOpfsSAHPoolVfs({});
  } catch (e) {
    throw new Error(
      `Cannot open offline storage (${errorMessage(e)}). If Stracker is open in another tab, close it; otherwise use Safari 16.4+ or Chrome.`,
      { cause: e },
    );
  }
}

async function openDatabase(): Promise<TrackedDb> {
  if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) {
    throw new Error(UNSUPPORTED_BROWSER_MESSAGE);
  }
  const pool = await installOfflineStorage();
  const db = createDb(new pool.OpfsSAHPoolDb(DB_FILE));
  prepareDb(db);
  db.takeWrittenTables(); // migration and seed writes are not news to anyone
  setDb(db);
  return db;
}

function post(message: RpcReply | WorkerStatus): void {
  self.postMessage(message);
}

const opened = openDatabase();
opened.then(
  () => post({ type: 'ready' }),
  (e) => post({ type: 'init-error', error: errorMessage(e) }),
);

async function handleRequest({ id, module, fn, args }: RpcRequest): Promise<void> {
  let db: TrackedDb;
  try {
    db = await opened;
  } catch (e) {
    post({ id, ok: false, error: errorMessage(e), tables: [] });
    return;
  }
  const reply = await dispatch(db, module, fn, args);
  const message: RpcReply = reply.ok
    ? { id, ok: true, result: reply.result, tables: reply.tables }
    : { id, ok: false, error: reply.error ?? 'Unknown error', tables: reply.tables };
  try {
    post(message);
  } catch (e) {
    // A result that cannot be cloned (DataCloneError) must still be answered, or the caller waits forever.
    post({ id, ok: false, error: errorMessage(e), tables: reply.tables });
  }
}

// One call at a time, in arrival order, so written-table tracking never mixes two calls.
let queue: Promise<void> = Promise.resolve();

self.onmessage = (event: MessageEvent<RpcRequest>) => {
  queue = queue.then(() => handleRequest(event.data));
};
