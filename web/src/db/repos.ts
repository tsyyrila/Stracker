/** The repository modules that run inside the database worker. */
export type Repos = {
  settings: typeof import('../repo/settings');
  library: typeof import('../repo/library');
  templates: typeof import('../repo/templates');
  programs: typeof import('../repo/programs');
  programLibrary: typeof import('../repo/programLibrary');
  workoutLibrary: typeof import('../repo/workoutLibrary');
  sessions: typeof import('../repo/sessions');
  bodyweight: typeof import('../repo/bodyweight');
  sickDays: typeof import('../repo/sickDays');
  progress: typeof import('../repo/progress');
  quests: typeof import('../repo/quests');
  achievements: typeof import('../repo/achievements');
  milestones: typeof import('../repo/milestones');
  extras: typeof import('../repo/extras');
  stats: typeof import('../repo/stats');
  backup: typeof import('../repo/backup');
  csvImport: typeof import('../repo/csvImport');
};

type AnyFn = (...args: never[]) => unknown;

/** Names of the exported functions of a module (its constants are left out). */
export type FunctionNames<M> = { [F in keyof M & string]: M[F] extends AnyFn ? F : never }[keyof M & string];

/** The chosen functions of a module as the main thread sees them: same arguments, result wrapped in a Promise. */
export type RemoteModule<M, N extends keyof M> = {
  [F in N]: M[F] extends (...args: infer A) => infer R ? (...args: A) => Promise<Awaited<R>> : never;
};
