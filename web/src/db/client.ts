import type { FunctionNames, RemoteModule, Repos } from './repos';
import { UNSUPPORTED_BROWSER_MESSAGE, type RpcRequest, type WorkerMessage } from './rpc';
import { createTableEvents } from './tableEvents';

interface PendingCall {
  resolve(value: unknown): void;
  reject(reason: Error): void;
}

const pendingCalls = new Map<number, PendingCall>();
let nextCallId = 1;
let failure: Error | undefined;

let settleReady: { resolve(): void; reject(reason: Error): void };
/** Settles once the worker has opened the database; rejects if it cannot. */
export const ready: Promise<void> = new Promise((resolve, reject) => {
  settleReady = { resolve, reject };
});
ready.catch(() => {});

const tableEvents = createTableEvents();
/** Runs the listener after every call that wrote tables. Returns a function that stops listening. */
export const onTablesWritten = tableEvents.subscribe;

/** Marks the database as unusable and fails everything waiting on it; the first failure is kept. */
function fail(error: Error): void {
  failure ??= error;
  settleReady.reject(error);
  for (const call of pendingCalls.values()) call.reject(error);
  pendingCalls.clear();
}

function handleWorkerMessage(message: WorkerMessage): void {
  if ('type' in message) {
    if (message.type === 'ready') settleReady.resolve();
    else fail(new Error(message.error));
    return;
  }
  const call = pendingCalls.get(message.id);
  pendingCalls.delete(message.id);
  tableEvents.notify(message.tables);
  if (!call) return;
  if (message.ok) call.resolve(message.result);
  else call.reject(new Error(message.error));
}

function startWorker(): Worker | undefined {
  if (typeof Worker === 'undefined') {
    fail(new Error(UNSUPPORTED_BROWSER_MESSAGE));
    return undefined;
  }
  const started = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  started.onmessage = (event: MessageEvent<WorkerMessage>) => handleWorkerMessage(event.data);
  started.onerror = (event) => fail(new Error(`The database worker failed: ${event.message || 'unknown error'}`));
  navigator.storage?.persist?.().catch(() => {});
  return started;
}

const worker = startWorker();

function callRepo(module: string, fn: string, args: unknown[]): Promise<unknown> {
  if (failure || !worker) return Promise.reject(failure ?? new Error(UNSUPPORTED_BROWSER_MESSAGE));
  return new Promise((resolve, reject) => {
    const id = nextCallId++;
    pendingCalls.set(id, { resolve, reject });
    const request: RpcRequest = { id, module, fn, args };
    try {
      worker.postMessage(request);
    } catch (e) {
      pendingCalls.delete(id);
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

/**
 * Builds the main-thread side of one repository module from its list of function names.
 * A misspelt name is a compile error here; a name missing from the list is one at the call site.
 */
function bindModule<K extends keyof Repos>(module: K) {
  return <N extends FunctionNames<Repos[K]>>(names: readonly N[]): RemoteModule<Repos[K], N> => {
    const remote: Record<string, (...args: unknown[]) => Promise<unknown>> = {};
    for (const name of names) remote[name] = (...args) => callRepo(module, name, args);
    return remote as RemoteModule<Repos[K], N>;
  };
}

/** Every repository function the UI calls: `api.sessions.finish(id)` runs in the worker and returns a Promise. */
export const api = {
  settings: bindModule('settings')(['getSettings', 'updateSettings']),
  library: bindModule('library')([
    'createExercise',
    'createMuscle',
    'getLibrarySnapshot',
    'listExercises',
    'removeExercise',
    'removeMuscle',
    'renameExercise',
    'renameMuscle',
    'setExerciseArchived',
    'setExerciseMuscleRole',
    'setExerciseNotes',
    'setExerciseType',
    'setMuscleArchived',
    'setOneRm',
  ]),
  templates: bindModule('templates')([
    'addExercise',
    'addSet',
    'createTemplate',
    'duplicateTemplate',
    'getTemplateDetail',
    'listTemplateSummaries',
    'normalizeIsolation',
    'removeExercise',
    'removeSet',
    'removeTemplate',
    'renameTemplate',
    'reorderExercises',
    'reorderSets',
    'replaceExercise',
    'setExerciseNotes',
    'setIsolationSets',
    'setTemplateArchived',
    'updateSet',
  ]),
  programs: bindModule('programs')([
    'addDay',
    'adjustWeekPercent',
    'addSlot',
    'addWeek',
    'applyOneRmUpdates',
    'copyWeek',
    'createProgram',
    'deleteProgram',
    'duplicateProgram',
    'getPlannedSetsForWeek',
    'getPlannedTonnage',
    'getProgramDetail',
    'listPrograms',
    'listWeekPercentLifts',
    'proposeOneRmUpdates',
    'removeSlot',
    'removeWeek',
    'renameProgram',
    'reorderSlots',
    'restartBlock',
    'setActive',
    'setNextPosition',
    'setProgramMax',
    'setProgramNotes',
    'setWeekName',
  ]),
  programLibrary: bindModule('programLibrary')(['addFromLibrary', 'listLibraryPrograms']),
  workoutLibrary: bindModule('workoutLibrary')(['addWorkoutFromLibrary', 'listLibraryWorkouts']),
  sessions: bindModule('sessions')([
    'addExercise',
    'addSet',
    'deleteSession',
    'discard',
    'finish',
    'getHome',
    'getInProgressId',
    'getLastFromTemplate',
    'getPreviousSets',
    'getSession',
    'getTemplatePreview',
    'getWeek',
    'listHistory',
    'moveExercise',
    'moveSet',
    'removeExercise',
    'removeSet',
    'replaceExercise',
    'setNotes',
    'skip',
    'startFreestyle',
    'startFromTemplate',
    'updateSet',
  ]),
  bodyweight: bindModule('bodyweight')(['deleteBodyweight', 'editBodyweight', 'listBodyweight', 'logBodyweight']),
  sickDays: bindModule('sickDays')(['listSickDays', 'setSickDay']),
  progress: bindModule('progress')(['getLastWorkoutXp', 'getProgress', 'getSessionAward']),
  quests: bindModule('quests')(['getWeekQuests']),
  achievements: bindModule('achievements')(['getAchievements']),
  milestones: bindModule('milestones')(['getMilestones']),
  extras: bindModule('extras')(['getTrainingDays', 'getRecords', 'getYearReview']),
  stats: bindModule('stats')(['exerciseE1rm', 'exerciseLoad', 'getBigThree', 'muscleLoad', 'oneRmRows', 'setOneRms']),
  backup: bindModule('backup')(['exportBackup', 'importBackup', 'inspectBackup']),
  csvImport: bindModule('csvImport')(['importCsv', 'previewCsv', 'readCsv']),
};

export type RepoApi = typeof api;
