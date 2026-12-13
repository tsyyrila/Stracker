export type Repos = {
  settings: typeof import('../repo/settings');
  library: typeof import('../repo/library');
  templates: typeof import('../repo/templates');
  programs: typeof import('../repo/programs');
  sessions: typeof import('../repo/sessions');
  bodyweight: typeof import('../repo/bodyweight');
  stats: typeof import('../repo/stats');
  backup: typeof import('../repo/backup');
  csvImport: typeof import('../repo/csvImport');
};

type AnyFn = (...args: never[]) => unknown;

export type RepoApi = {
  [M in keyof Repos]: {
    [F in keyof Repos[M] as Repos[M][F] extends AnyFn ? F : never]: Repos[M][F] extends (...a: infer A) => infer R
      ? (...a: A) => Promise<Awaited<R>>
      : never;
  };
};
