# Plan: Port the web app from Svelte 5 to React, and simplify it

**Status:** planned · **Profile:** lean

## Objective

Rewrite the UI of `web/` in React 19 with the same screens, behaviour and look, and make all of `web/src` and
`web/test` plainly readable: short functions, obvious data flow, no metaprogramming, comments only where the why
is not obvious. The Android app (`android/`) is out of scope. The SQLite database, its schema and the backup format
stay exactly as they are, so data already on a phone keeps working.

Finished means, in `web/`: no Svelte file or dependency is left; `npm run lint`, `npm run typecheck`, `npm test`
and `npm run build` succeed; every screen works in `npm run dev` with the same behaviour as before; data written by
the Svelte version opens unchanged.

One deliberate exception to "same as before": the Settings screen is ported straight into the new layout from
`.claude/plans/settings-layout.md` (task T10), instead of being ported 1:1 and then redesigned.

## Approach

### Stack evaluation

| Concern | Now | After | Why |
|---|---|---|---|
| UI framework | Svelte 5 runes | **React 19**, function components + hooks | Requested. |
| Build | Vite 8 | Vite 8 + `@vitejs/plugin-react` | Fine as is. |
| Language | TypeScript strict | Same | Fine as is. |
| Routing | 50-line hash router on a Svelte store | Same router, exposed as `useRoute()` | Hash routing suits GitHub Pages (`base: './'`); react-router adds nothing this app needs. |
| Data access | sqlite-wasm in a worker, nested-Proxy RPC, Svelte `readable` live queries | Same worker and schema; explicit typed `api` object; framework-free table-change events + `useLiveQuery` hook | Keeps phone data. Removes the Proxy and the Svelte coupling in `db/`. |
| App state | Svelte stores, `.svelte.ts` module state | One 20-line `createStore` + `useStore` (useSyncExternalStore) | No Redux/Zustand/Context needed: data lives in SQLite, the rest is 4 tiny values. |
| Styling | Scoped `<style>` + ~30 `:global` overrides | **CSS Modules** (`X.module.css`) + existing `theme.css` | Built into Vite, scoped like Svelte. `:global` hacks become explicit `className` props. |
| Transitions | `svelte/transition` | CSS keyframes + a small `usePresence` hook for exit animations | No animation library. |
| Icons | `@lucide/svelte` | `lucide-react` | Same icon set. |
| Charts | uPlot | uPlot | Framework-free, already fine. |
| PWA | vite-plugin-pwa | Same | Fine as is. |
| Tests | Vitest (node) for db/domain/repo | Same + jsdom + `@testing-library/react` for the few tricky hooks/components | Covers the parts the port could break quietly. |
| Lint | none (`svelte-check`) | **ESLint** with `typescript-eslint` and `eslint-plugin-react-hooks`; `tsc --noEmit` as `typecheck` | The hooks rules catch stale closures and missing effect deps, React's main maintenance trap. |
| Not added | — | React Compiler, react-router, state library, UI kit, Tailwind, Prettier | Each adds a concept without solving a problem this app has. |

### Design decisions

- **Big-bang port on branch `react-port`.** Pushing to `main` deploys to GitHub Pages, so nothing lands on `main`
  until wave 3 is verified. Svelte and React screens cannot be mixed, so the app does not run between waves 0 and 3;
  each task is checked with `tsc` and tests for its own folder. The old `.svelte` files are the behaviour spec until
  the task that replaces them deletes them.
- **The repository API is frozen.** Workers in wave 2 call `api.<module>.<fn>()` exactly as the Svelte screens do.
  Wave 1 may delete unused repo functions and restructure internals, but not rename or re-sign exported ones.
- **Data-first hooks.** `useLiveQuery(tables, load, deps)` replaces `liveQuery` stores. Remounting by route id
  (`{#key}`) becomes React `key=` on the screen.
- **Readability rules** (in every task block): see "Shared rules".
- Wave-1 tasks own disjoint folders: T2 `db/` + data hooks, T3 `repo/ backup/ domain/`, T4 `ui/common/`.
- Shared input parsing (`parseDecimal`, `parseIntInRange`) moves to `domain/numbers.ts` in wave 1, so wave 2
  removes the three copies of trim/comma/range logic in the SetRow/ExerciseBlock components.

## Shared rules (append to every task prompt)

- Load the `concise-comments` skill first.
- Work only in `C:\Work\Priv\Stracker\web` on the current branch. Run npm commands from `web/`. Do not commit, do not
  switch branches, do not touch `android/`. Write only the files your task lists; if you need a change elsewhere, say
  so in your report.
- Never add authorship lines; if a file header needs an author it is `T. Syyrilä`. No AI attribution anywhere.
- Do not change the database schema, migrations, SQL semantics, the backup file format, or the exported names and
  parameters of functions in `src/repo/*` (callers use them as `api.<module>.<fn>(...)`).
- When porting a `.svelte` file, it is the behaviour spec: keep every behaviour, label, class of interaction and edge
  case (commit-on-blur, Enter to commit, rejected input resets, Escape closes, iOS flush-on-hide). Visual reference:
  `docs/screenshots/*.png`. Delete each `.svelte` / `.svelte.ts` file once its replacement exists.
- React style, for readability over cleverness:
  - Function components, named exports, one component per file, props typed as `interface XProps` above it.
  - Derive values during render. `useEffect` only to sync with something outside React (database, DOM, timers,
    window events). Reset state on prop change with a `key` on the parent, not with an effect.
  - No `useMemo`, `useCallback`, `React.memo` or Context unless a comment says what measured problem it solves.
  - Svelte snippets become `ReactNode` props (`children`, `actions`) or a `renderRow(item, index)` function prop.
  - `class:x={cond}` becomes a plain template string or a tiny `classNames(...)` from `src/ui/common/classNames.ts`.
  - Styles go in `X.module.css` next to `X.tsx`, using variables from `src/ui/common/theme.css`. No `:global` except
    for third-party markup (uPlot). A parent that styled a child via `:global(.foo)` passes `className` instead.
- General: TypeScript strict, no `any`, no non-null `!` unless the reason is in a comment. Functions over ~50 lines
  are split into named steps. Early returns over nesting. Names say what a thing is, not how it is built.
- Report in 10 lines or fewer: what changed, what you could not port faithfully, anything outside your files you
  needed. No diffs.

## Task graph

| ID | Task | Role | Model | Effort | Wave | Depends on | Writes | Why this tier | Status |
|----|------|------|-------|--------|------|------------|--------|---------------|--------|
| T1 | Toolchain, entry, router, store | developer | sonnet | — | 0 | — | `package.json`, lockfile, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/router.ts`, `src/ui/hooks/useStore.ts`, `src/ui/hooks/pwaUpdate.ts`, `src/vite-env.d.ts`; deletes `svelte.config.js`, `src/main.ts`, `src/App.svelte` | settled choices, standard Vite React setup | pending |
| T2 | Data layer: explicit api, table events, data hooks | senior-developer | sonnet | high | 1 | T1 | `src/db/*`, `src/ui/hooks/useLiveQuery.ts`, `src/ui/hooks/useSettings.ts`, `test/db/*` | changes the shared data contract; stale-query bugs are silent | done |
| T3 | Non-UI readability pass | developer | sonnet | — | 1 | T1 | `src/repo/*`, `src/backup/*`, `src/domain/*`, `test/domain/*`, `test/repo/*` | refactor behind a frozen API, guarded by tests | done |
| T4 | Common components and app shell | senior-developer | sonnet | high | 1 | T1 | `src/ui/common/*` (incl. new `toast.ts`, `Toast.tsx`, `usePresence.ts`, `useFlushOnHide.ts`, `classNames.ts`) | sets the patterns every screen copies; NumberField/Sheet semantics are subtle | done |
| T5 | Workout screens | developer | sonnet | — | 2 | T2, T3, T4 | `src/ui/workout/*` | port along settled patterns | done |
| T6 | Program screens incl. SortableList | senior-developer | sonnet | high | 2 | T2, T3, T4 | `src/ui/program/*` | pointer-drag/autoscroll list, rejected-edit resets | done |
| T7 | Stats screens incl. uPlot Chart | senior-developer | sonnet | high | 2 | T2, T3, T4 | `src/ui/stats/*` | uPlot lifecycle, resize, effect deps | done |
| T8 | History and library screens | developer | sonnet | — | 2 | T2, T3, T4 | `src/ui/history/*`, `src/ui/library/*` | port along settled patterns | done |
| T10 | Settings screens, ported into the new settings layout | developer | sonnet | — | 2 | T2, T3, T4 | `src/ui/settings/*`, `test/ui/ColorEditor.test.tsx` | layout fully specified; ColorEditor sync is the one subtle part, covered by a test | done |
| T9 | Integration, UI tests, docs | developer | sonnet | — | 3 | T5–T8, T10 | anything needed to build; `test/ui/*`; `ARCHITECTURE.md`, `README.md` web sections | fixing seams between parallel tasks | done |
| T11 | Muscle picker grouped by body region | developer | sonnet | — | 3 | T9 | `src/domain/muscleRegions.ts`, `test/domain/muscleRegions.test.ts`, `src/ui/common/LogChip.*`, `src/ui/library/ExerciseDetail.*` | fully specified in muscle-picker.md | done |
| R | Review of the whole port | code-reviewer | sonnet | — | 3 | T9 | — | lean profile: one review at the end | pending |

After R the architect runs the app in the browser pane and walks every screen before reporting.

## Tasks

### T1 — Toolchain, entry, router, store

**Writes:** `web/package.json`, `web/package-lock.json`, `web/vite.config.ts`, `web/tsconfig.json`,
`web/eslint.config.js` (new), `web/index.html`, `web/src/main.tsx` (new), `web/src/App.tsx` (new),
`web/src/router.ts`, `web/src/ui/hooks/useStore.ts` (new), `web/src/ui/hooks/pwaUpdate.ts` (new), `web/src/vite-env.d.ts`.
Deletes `web/svelte.config.js`, `web/src/main.ts`, `web/src/App.svelte`.
**Reads:** `web/src/App.svelte`, `web/src/main.ts`, `web/src/ui/common/UpdatePrompt.svelte`, `.github/workflows/pages.yml`

**Goal:** switch the toolchain from Svelte to React so the other tasks can write `.tsx`.

**Context**

The web app is a Vite PWA in `web/`. The rest of `src/` is still Svelte after this task; that is expected — later
tasks port it. `npm run build` will fail until wave 3; do not try to make it pass.

**Contract**

```ts
// src/ui/hooks/useStore.ts — the app's only state primitive besides React state
export interface Store<T> { get(): T; set(value: T): void; subscribe(listener: () => void): () => void }
export function createStore<T>(initial: T): Store<T>;
export function useStore<T>(store: Store<T>): T;   // useSyncExternalStore

// src/router.ts — same parsing and history.state.idx logic as today, Svelte store removed
export interface Route { path: string; segments: string[]; query: URLSearchParams }
export function useRoute(): Route;
export function navigate(path: string, opts?: { replace?: boolean }): void;
export function back(fallback?: string): void;

// src/ui/common/UpdatePrompt.tsx is written by T4; main.tsx only needs this store, which T1 creates in
// src/ui/hooks/pwaUpdate.ts:
export const pwaUpdate: Store<{ needed: boolean; apply: () => void }>;
```

`App.tsx` waits for `ready` from `./db/client` (unchanged export) and renders `<AppShell />` from
`./ui/common/AppShell` (named export, written by T4), a "Loading…" status while waiting and the same error text as
`App.svelte` on failure. It imports `./ui/common/theme.css`.

**Steps**

1. Dependencies: remove `svelte`, `@sveltejs/vite-plugin-svelte`, `@tsconfig/svelte`, `svelte-check`,
   `@lucide/svelte`. Add `react`, `react-dom`, `lucide-react`; dev: `@vitejs/plugin-react`, `@types/react`,
   `@types/react-dom`, `@testing-library/react`, `eslint`, `@eslint/js`, `typescript-eslint`,
   `eslint-plugin-react-hooks`, `globals`. Keep `jsdom`. Latest stable versions; `npm install`.
2. Scripts: `dev`, `build` (`vite build`), `preview`, `typecheck` (`tsc --noEmit`), `lint` (`eslint .`), `test`.
   Remove `check`.
3. `vite.config.ts`: react plugin instead of svelte; drop the unused `$lib` alias; keep PWA, worker, optimizeDeps,
   `server.fs.allow` and test settings (environment stays `node`, include `test/**/*.test.{ts,tsx}`; UI tests opt in per file with
   `// @vitest-environment jsdom`). `tsconfig.json`: standalone (no `@tsconfig/svelte`), `jsx: react-jsx`, strict,
   include `src`, `test`, `vite.config.ts`; drop the `$lib` path.
4. `eslint.config.js`: flat config — `@eslint/js` recommended, `typescript-eslint` recommended,
   `react-hooks` recommended rules as errors; ignore `dist`, `dev-dist`. No style rules.
5. Write `useStore.ts`, `pwaUpdate.ts`, rewrite `router.ts`, `main.tsx` (registerSW as today, `createRoot`),
   `App.tsx`; point `index.html` at `/src/main.tsx` and give the root element the same id. Delete the three files.
6. Update `test/db/live.test.ts` only if it blocks `npm test` from starting — otherwise leave it for T2.

**Acceptance**

- `npm install` clean; `npx eslint src/router.ts src/ui/hooks src/main.tsx src/App.tsx` passes.
- `npx tsc --noEmit` reports no errors in the files this task wrote (errors elsewhere are expected).
- `npm test` runs; all tests except possibly `test/db/live.test.ts` pass.
- No `svelte` package in `package.json`.

**Out of scope:** everything under `src/db`, `src/repo`, `src/ui` other than `ui/hooks/useStore.ts` and
`ui/hooks/pwaUpdate.ts`.

---

### T2 — Data layer: explicit api, table events, data hooks

**Writes:** `web/src/db/*`, `web/src/ui/hooks/useLiveQuery.ts`, `web/src/ui/hooks/useSettings.ts`, `web/test/db/*`
**Reads:** `web/src/repo/*` (signatures only), `web/src/ui/**/*.svelte` (to see how `liveQuery` is used)

**Goal:** make `src/db` framework-free and readable, and give React one simple hook for live data.

**Context**

The database and every repository run in a Web Worker (`db/worker.ts`) on `@sqlite.org/sqlite-wasm` with the
`opfs-sahpool` VFS. The main thread calls them through `db/client.ts`, which today builds `api.<module>.<fn>()` with
nested `Proxy` objects typed by a mapped type in `db/repos.ts`. Each worker reply lists the tables the call wrote
(`db/sqlite.ts` detects them from SQL text plus a cascade table); `db/live.ts` re-runs Svelte `readable` queries
whose tables were written. Repository modules are being cleaned up in parallel by another task (T3), which keeps
every exported function name and signature — so build on the names, not the bodies.

**Contract**

```ts
// src/db/client.ts
export const ready: Promise<void>;                                   // unchanged
export const api: RepoApi;                                           // same call shape: api.sessions.finishSession(id)
export function onTablesWritten(listener: (tables: readonly TableName[]) => void): () => void;

// src/ui/hooks/useLiveQuery.ts
// Runs load() on mount, when deps change, and whenever a call writes one of `tables`.
// Returns undefined until the first result. Results of superseded loads are dropped. Errors are logged.
export function useLiveQuery<T>(tables: readonly TableName[], load: () => Promise<T>, deps: React.DependencyList): T | undefined;

// src/ui/hooks/useSettings.ts — replaces the repeated liveQuery(['setting'], getSettings)
export function useSettings(): Settings | undefined;
```

**Steps**

1. Replace the nested `Proxy` in `client.ts` with an explicit, typed object: one entry per repository module,
   each built by a small `bindModule(name, functionNames)` helper whose name list is type-checked against the module
   (a missing or misspelt name must be a compile error at the call site or in the list). List every exported
   function the UI uses today (grep `api\.` in `src/ui`). Keep `RepoApi` but write its type so a reader can follow
   it, with a one-line comment.
2. Replace `db/live.ts` with a framework-free listener set (`createTableEvents()` with `subscribe`/`notify`) used
   by `client.ts`; no `svelte/store` anywhere in `db/`.
3. Make `client.ts` easy to read top to bottom: worker start-up, request/reply bookkeeping, failure handling. Keep
   behaviour identical (ready/failure semantics, `navigator.storage.persist`, error texts).
4. Readability pass over the rest of `db/` (`dispatch.ts`, `sqlite.ts`, `worker.ts`, `bootstrap.ts`, `connection.ts`,
   `migrations.ts`, `schema.ts`, `seed.ts`, `types.ts`): split long functions, name magic values, add a short why
   comment to the write-detection regexes and the `CASCADES` table. Do not change SQL, schema or migration logic.
5. Write `useLiveQuery` and `useSettings` (use `useEffect`; a version counter to drop stale results; no
   `useMemo`/`useCallback`).
6. Update `test/db/live.test.ts` for the new table events; keep the other `test/db` tests passing.

**Acceptance**

- `npx tsc --noEmit` shows no errors in `src/db`, `src/ui/hooks`, `test/db`.
- `npx eslint src/db src/ui/hooks test/db` passes.
- `npm test -- test/db` passes.
- `grep -r "Proxy\|svelte" src/db` finds nothing.

**Out of scope:** `src/repo/*` (T3), `src/ui/common/*` (T4), any `.svelte` file.

---

### T3 — Non-UI readability pass

**Writes:** `web/src/repo/*`, `web/src/backup/*`, `web/src/domain/*` (incl. new `domain/numbers.ts`),
`web/test/domain/*`, `web/test/repo/*`
**Reads:** `web/src/db/types.ts`, `web/src/db/sqlite.ts` (the `Db` interface), `web/src/ui/**/*.svelte` (callers),
`ARCHITECTURE.md`

**Goal:** make repositories, backup and domain code easy to follow without changing what they do.

**Context**

These are plain TypeScript modules with no framework code; the repositories run inside the database worker on a
synchronous `Db` (`all/get/run/tx`). Screens call every exported repo function by name through an RPC layer, so
**exported names and parameter lists of `src/repo/*` must not change**. Known hotspots: `backup/format.ts`
`decode()` (~91 lines) and `validate()` (~59), `repo/backup.ts` `readRows()` (~58), `repo/sessions.ts` (549 lines,
~35 functions; the rotation logic around `nextSlotTemplateId`/`advanceRotation` is hard to follow),
`repo/templates.ts`, `repo/programs.ts`, `repo/library.ts`.

**Contract**

```ts
// src/domain/numbers.ts — input parsing shared by the set editors (used by wave 2)
// Accepts surrounding whitespace and ',' as decimal separator. Returns null for empty or invalid text.
export function parseDecimal(text: string): number | null;
// Whole numbers only; null if invalid or outside [min, max].
export function parseIntInRange(text: string, min: number, max: number): number | null;
```

Read the parsing in `ui/workout/SetRow.svelte` (`weightChanged`/`repsChanged`/`rpeChanged`),
`ui/program/SetRow.svelte` (`commitReps`/`commitPercent`) and `ui/program/ExerciseBlock.svelte`
(`parseInt1`/`commitCount`/`commitReps`) first. If they clamp instead of rejecting, or differ in a way these two
functions cannot express, add the smallest extra function that covers it and say so in your report.

**Steps**

1. Write `domain/numbers.ts` with tests in `test/domain/numbers.test.ts`.
2. Split the long functions above into named steps. Inside `repo/sessions.ts` group functions under short section
   comments (lifecycle, editing, queries) and make the rotation logic readable; you may move private helpers into new
   non-exported files under `src/repo/` only if they are not repository modules (put them in `src/repo/internal/`).
3. Remove dead exports only after confirming no caller in `src/ui` (including `api.<module>.<fn>` uses):
   candidates `domain/units.ts` `stepOf`, `repo/library.ts` `updateExercise`, `repo/programs.ts`
   `setProgramArchived`, `repo/templates.ts` `listTemplates`. List what you removed.
4. Readability over the rest of `domain/` and `repo/`: clear names, early returns, comments only for non-obvious why.
5. Add tests where a refactored function had none and the refactor was more than renaming (at least
   `backup/format.ts` decode/validate edge cases if not already covered).

**Acceptance**

- `npm test -- test/domain test/repo` passes, with the new tests.
- `npx tsc --noEmit` shows no errors in `src/repo`, `src/backup`, `src/domain`, `test/domain`, `test/repo`.
- `npx eslint src/repo src/backup src/domain test/domain test/repo` passes.
- No exported repo function was renamed or re-signed (only listed dead ones removed).

**Out of scope:** `src/db/*` (T2), all UI files, SQL behaviour, the backup format.

---

### T4 — Common components and app shell

**Writes:** `web/src/ui/common/*` (replace every `.svelte` / `.svelte.ts` there with `.tsx` / `.ts` +
`.module.css`; keep `theme.css`, `theme.ts`). New: `ui/common/toast.ts`, `ui/common/Toast.tsx` (moved from
`ui/program/toast.ts` / `Toast.svelte` — do not delete those two, T6 does), `ui/common/usePresence.ts`,
`ui/common/useFlushOnHide.ts`, `ui/common/classNames.ts`.
**Reads:** `web/src/ui/common/*.svelte`, `web/src/ui/program/toast.ts`, `web/src/ui/program/Toast.svelte`,
`web/src/router.ts`, `web/src/ui/hooks/*`, `docs/screenshots/*`

**Goal:** port the shared components so every screen task in wave 2 can build on them.

**Context**

`ui/common` holds the app frame (`AppShell`), dialogs (`Sheet`, `ConfirmDialog`, `TextPrompt`), inputs
(`NumberField`, `SearchPicker`), layout pieces (`TopBar`, `LogRow`, `StatTile`, …), `Icon` (lucide), and the PWA
`UpdatePrompt`. T2 is writing `useLiveQuery`/`useSettings` in parallel (contract below); T1 already wrote
`useStore`, `pwaUpdate` and `useRoute`.

Subtle semantics to keep:
- **NumberField**: shows its own text while focused; syncs from `value` only when not focused; commits on blur,
  Enter and the step buttons; `onChange` may return `false` to reject, which resets the text to `value`; commits on
  unmount, `pagehide` and `visibilitychange` (iOS does not blur). Parents reset it after a rejected edit with a key.
- **useFlushOnHide** (from `flushOnHide.svelte.ts`): always calls the *latest* callback (keep it in a ref).
- **Sheet**: enter/leave animations, drag-to-dismiss with velocity, Escape closes.
- **TextPrompt / ConfirmDialog**: focus-and-select on open, reset text when reopened, Escape closes.

**Contract**

```ts
// consumed from T2 (may not exist yet when you start; code against it):
export function useLiveQuery<T>(tables: readonly TableName[], load: () => Promise<T>, deps: React.DependencyList): T | undefined;
export function useSettings(): Settings | undefined;   // src/ui/hooks/useSettings.ts

// produced here, used by wave 2:
export function usePresence(open: boolean, durationMs: number): { mounted: boolean; leaving: boolean };
export function useFlushOnHide(flush: () => void): void;
export function classNames(...parts: (string | false | null | undefined)[]): string;
// toast.ts — same behaviour as ui/program/toast.ts
export function showToast(message: string): void;
export function attempt<T>(fn: () => Promise<T>, failureMessage?: string): Promise<T | undefined>; // match the existing signature
export function useToast(): string | null;

// AppShell.tsx renders feature roots by first route segment, keyed by that segment:
//   import { WorkoutRoot } from '../workout/WorkoutRoot'; ... HistoryRoot, ProgramRoot (route 'programs'),
//   StatsRoot, LibraryRoot, SettingsRoot — each `({ segments }: { segments: string[] }) => JSX.Element`.
// Those files are written in wave 2; import errors for them are expected.
```

Components keep their Svelte prop names where possible; snippets become `ReactNode` props (`children`, `actions`
on `TopBar`); `class` becomes `className`. Put a short doc comment above each component listing anything a caller
must know (as the Svelte files do in their header comment).

**Steps**

1. `classNames.ts`, `usePresence.ts`, `useFlushOnHide.ts`, `toast.ts`.
2. Port the simple presentational components, then `Icon` (lucide-react, same name map), `TopBar`, `Sheet`,
   `ConfirmDialog`, `TextPrompt`, `SearchPicker`, `NumberField`, `Toast`, `UpdatePrompt` (reads `pwaUpdate`),
   `AppShell` (theme via `applyTheme` in an effect, redirect to `/workout` for unknown roots, bottom nav).
3. Move each component's scoped CSS into its `.module.css`. Where a Svelte parent styled a child with `:global`,
   give the child a `className` prop instead.
4. Add tests: `test/ui/NumberField.test.tsx` (commit on blur/Enter, reject resets, no overwrite while focused) and
   `test/ui/usePresence.test.ts`, with `// @vitest-environment jsdom`.
5. Delete the replaced `.svelte` / `.svelte.ts` files in `ui/common`.

**Acceptance**

- `npx tsc --noEmit` shows no errors in `src/ui/common` other than AppShell's imports of the six feature roots.
- `npx eslint src/ui/common test/ui` passes.
- `npm test -- test/ui` passes.
- No `.svelte` file left in `src/ui/common`.

**Out of scope:** feature folders, `src/ui/hooks/*`, `src/db/*`.

---

### T5 — Workout screens

**Writes:** `web/src/ui/workout/*`
**Reads:** `web/src/ui/common/*`, `web/src/ui/hooks/*`, `web/src/router.ts`, `web/src/domain/numbers.ts`,
`web/src/db/client.ts`, `docs/screenshots/workout.png`, `docs/screenshots/active-workout.png`

**Goal:** port the workout feature (`WorkoutRoot`, `WorkoutHome`, `NextTemplate`, `ActiveWorkout`,
`SessionEditor`, `ExerciseBlock`, `SetRow`, `NotesField`, `ElapsedClock`, `ActionSheet`, `format.ts`) to React.

**Context**

This is the screen used mid-workout, so input latency matters: queries stay narrow and fields keep local text while
focused (that is `NumberField`'s job). Read `ui/common/NumberField.tsx`, `Sheet.tsx` and `TopBar.tsx` first and use
them as the pattern. Data: `useLiveQuery(tables, () => api.x.y(...), [deps])`, settings via `useSettings()`.
`format.ts` mixes formatting with side-effect helpers (`act`, `commitFocused`): keep pure formatting in `format.ts`
and move the helpers to `ui/workout/actions.ts`. Replace the inline weight/reps/RPE parsing in `SetRow` with
`domain/numbers.ts`. `ElapsedClock` uses a drift-corrected timer; keep that.

**Contract:** `export function WorkoutRoot({ segments }: { segments: string[] })` in `ui/workout/WorkoutRoot.tsx`.

**Acceptance**

- `npx tsc --noEmit` and `npx eslint src/ui/workout` show no errors in `src/ui/workout`.
- No `.svelte` file left in `src/ui/workout`.

**Out of scope:** other feature folders, `ui/common` (report needed changes instead).

---

### T6 — Program screens incl. SortableList

**Writes:** `web/src/ui/program/*` (and delete `ui/program/toast.ts` and `ui/program/Toast.svelte`, now in
`ui/common`)
**Reads:** `web/src/ui/common/*`, `web/src/ui/hooks/*`, `web/src/router.ts`, `web/src/domain/numbers.ts`,
`web/src/db/client.ts`, `docs/screenshots/program.png`, `docs/screenshots/template.png`

**Goal:** port the program feature (`ProgramRoot`, `ProgramsHome`, `ProgramDetail`, `TemplateEditor`,
`ExerciseBlock`, `SetRow`, `SortableList`, `TabRow`) to React.

**Context**

- `SortableList.svelte` is the hardest piece: pointer-capture dragging by a grip (`[data-grip]`), measured row
  offsets, a requestAnimationFrame autoscroll loop, ArrowUp/ArrowDown reordering with focus restored to the grip
  afterwards, and a local order that follows `items` but is overwritten on drop. In React: keep pointer/drag
  bookkeeping in one `useRef` object (it must not re-render per move), keep the visible order in state, reset it
  from `items` when `items` changes (compare, do not use an effect that fights the drop), render rows through
  `renderRow(item, index)` and mark grips with a `data-grip` attribute; style grips with a class, not `:global`.
- `ProgramsHome` / `ProgramRoot` share a `tab` via `$bindable`: lift the state to `ProgramRoot` and pass
  `tab` + `onTabChange`.
- `SetRow` and `ExerciseBlock` reset their `NumberField`s after a rejected edit through keys (`repsKey`,
  `percentKey`, `countKey`): keep that with React `key`s. Replace their parsing with `domain/numbers.ts`.
- Toasts: `showToast` / `attempt` now come from `ui/common/toast.ts`.

**Contract:** `export function ProgramRoot({ segments }: { segments: string[] })` in `ui/program/ProgramRoot.tsx`.

**Acceptance**

- `npx tsc --noEmit` and `npx eslint src/ui/program` show no errors in `src/ui/program`.
- `test/ui/SortableList.test.tsx` (jsdom) covers keyboard reordering calling `onReorder` with the new order.
- No `.svelte` or `toast.ts` file left in `src/ui/program`.

**Out of scope:** other feature folders, `ui/common`.

---

### T7 — Stats screens incl. uPlot Chart

**Writes:** `web/src/ui/stats/*`
**Reads:** `web/src/ui/common/*`, `web/src/ui/hooks/*`, `web/src/router.ts`, `web/src/db/client.ts`,
`web/src/domain/*`, `docs/screenshots/{e1rm,weekly-load,bodyweight,exercise,one-rm}.png`

**Goal:** port the stats feature (`StatsRoot`, `E1rmTab`, `WeeklyLoadTab`, `BodyweightTab`, `ExerciseLoad`,
`MuscleLoad`, `Chart`, `CalendarSheet`, `ExercisePicker`, `ExerciseSelector`, `RangeChips`, `SectionHeader`,
`format.ts`) to React.

**Context**

- `Chart.svelte` wraps uPlot. Its 111-line `build()` reads theme colours from CSS variables, sets up axes, series and
  a pointer-pick handler, and depends implicitly on props and `selectedX`. In React: one `useEffect` that creates
  the uPlot instance and destroys it in cleanup, with explicit deps; a `ResizeObserver` instead of
  `bind:clientWidth` (resize via `setSize`, do not rebuild); split `build()` into named helpers (`readThemeColors`,
  `buildAxes`, `buildSeries`, …). `:global(.uplot)` styling is the one allowed `:global`.
- `CalendarSheet` resets year/month each time it opens: reset by keying it on open, not with an effect.
- `BodyweightTab` (274 lines) is the biggest screen: split it into the chart section, the entry form and the entry
  list as separate components in this folder.
- Check whether `ExercisePicker` and `ExerciseSelector` overlap; merge them if one can serve both callers without
  flags, otherwise leave both and say why.

**Contract:** `export function StatsRoot({ segments }: { segments: string[] })` in `ui/stats/StatsRoot.tsx`.

**Acceptance**

- `npx tsc --noEmit` and `npx eslint src/ui/stats` show no errors in `src/ui/stats`.
- No `.svelte` file left in `src/ui/stats`.

**Out of scope:** other feature folders, `ui/common`.

---

### T8 — History and library screens

**Writes:** `web/src/ui/history/*`, `web/src/ui/library/*`
**Reads:** `web/src/ui/common/*`, `web/src/ui/hooks/*`, `web/src/router.ts`, `web/src/db/client.ts`,
`docs/screenshots/history.png`

**Goal:** port history (`HistoryRoot`, `HistoryList`, `SessionDetail`, `state.svelte.ts`) and library
(`LibraryRoot`, `LibraryHome`, `ExerciseDetail`, `MuscleDetail`) to React.

**Context**

- `history/state.svelte.ts` holds which years are open across navigation: make it a `createStore` from
  `ui/hooks/useStore.ts` in `history/openYears.ts`.
- `LibraryHome` has three `$bindable` props (`tab`, `type`, `showArchived`) owned by `LibraryRoot`: lift them to
  `LibraryRoot` and pass value + setter pairs.
- `ExerciseDetail` uses the flush-on-hide pattern: use `useFlushOnHide` from `ui/common`.

**Contract:** `HistoryRoot`, `LibraryRoot`, each `({ segments }: { segments: string[] })`, named exports in
`<Folder>Root.tsx`.

**Acceptance**

- `npx tsc --noEmit` and `npx eslint src/ui/history src/ui/library` show no errors there.
- No `.svelte` / `.svelte.ts` file left in the two folders.

**Out of scope:** other feature folders, `ui/common`.

---

### T10 — Settings screens, ported into the new settings layout

**Writes:** `web/src/ui/settings/*`, `web/test/ui/ColorEditor.test.tsx`
**Reads:** `.claude/plans/settings-layout.md` (the layout spec — read it in full), `web/src/ui/settings/*.svelte`,
`web/src/ui/common/*`, `web/src/ui/hooks/*`, `web/src/router.ts`, `web/src/db/client.ts`,
`docs/screenshots/settings.png`

**Goal:** port settings (`SettingsRoot`, `SettingsMain`, `ColorEditor`, `OneRmScreen`, `CsvImportScreen`,
`backupFile.ts`) to React, building `SettingsMain` and `ColorEditor` directly in the target layout of
`settings-layout.md` rather than as 1:1 copies.

**Context**

- `settings-layout.md` was written against the Svelte code; translate it: `$state customOpen` → `useState`,
  `onclick` → `onClick`, "`npm run check`" → `npm run typecheck`. Its target layout, row types, section names, texts
  and "Not in scope" list all apply unchanged. `OneRmScreen` and `CsvImportScreen` are plain 1:1 ports.
- Row types: implement the choice row and the link row as two small components in this folder
  (`ChoiceRow.tsx`, `LinkRow.tsx`) built on `LogRow`/`LogChip`/`Icon` from `ui/common`. Do not add a switch row.
  Do not edit `ui/common`; if a common component lacks something, say so in your report.
- `ColorEditor` keeps hex and r/g/b fields in sync with a `value` prop without overwriting the field being typed in
  (Svelte uses `$effect` + `untrack`). In React: hold the field texts in state, update them from `value` only when
  the parsed field differs from `value` (compare during render with a "previous value" state, the React-documented
  pattern), never with an effect that writes state on every change. `customOpen` starts `true` when the current
  color is not one of the presets.
- Settings and CSV import use hidden file inputs (`bind:this`): use `useRef`.
- Leave `e1rmFormula` in settings, types, backup and stats untouched; only its UI row goes.

**Contract:** `export function SettingsRoot({ segments }: { segments: string[] })` in `ui/settings/SettingsRoot.tsx`.

**Acceptance**

- `npx tsc --noEmit` and `npx eslint src/ui/settings test/ui/ColorEditor.test.tsx` show no errors there.
- `test/ui/ColorEditor.test.tsx` (jsdom): typing a partial hex does not get overwritten; a new `value` prop updates
  the fields; Custom… opens and closes the fields; a non-preset color starts with Custom open.
- `SettingsMain.tsx` has exactly the sections and rows of the target layout, and no Estimated 1RM formula row.
- No `.svelte` file left in `src/ui/settings`.

**Out of scope:** other feature folders, `ui/common`, Android, settings storage, the backup format, routing.

---

### T9 — Integration, UI tests, docs

**Writes:** any file under `web/` needed to make the checks pass (keep fixes minimal and list them);
`web/test/ui/*`; the web-app sections of `ARCHITECTURE.md` and `README.md`.
**Reads:** everything under `web/`, `.claude/plans/react-port.md` (shared rules and contracts)

**Goal:** make the React app build, lint, typecheck and test clean, and document the new stack.

**Steps**

1. Move the inline status styles in `src/App.tsx` into `src/App.module.css`.
2. `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`; fix seams between the wave-2 tasks (prop
   mismatches, imports, unused code). Do not redesign components.
2. `grep -ri svelte web/src web/test web/index.html web/vite.config.ts web/package.json` finds nothing (apart from
   prose in docs, if any).
3. Add `test/ui/router.test.ts` (parse, navigate/back with `history.state.idx`) and
   `test/ui/useLiveQuery.test.tsx` (reloads on a matching table write, ignores other tables, drops stale results),
   both jsdom, mocking `db/client`.
4. Add an `ArrowLeftRight` entry to `ui/common/Icon.tsx` and use it in `ui/program` instead of the direct `lucide-react` import.
5. Update `ARCHITECTURE.md`/`README.md` wherever they describe the web stack (Svelte → React, CSS Modules, lint and
   typecheck scripts). Leave Android sections alone.

**Acceptance**

- All four commands succeed in `web/`.
- No Svelte references in code or config.

**Out of scope:** behaviour changes, Android, the GitHub workflow (it already runs `npm ci`, `npm test`,
`npm run build`).

---

### T11 — Muscle picker grouped by body region

Added during wave 3 at the user's request (via the exercise-page session). Runs after T9, alongside the review;
the architect re-runs all four checks afterwards.

**Writes:** `web/src/domain/muscleRegions.ts` (new), `web/test/domain/muscleRegions.test.ts` (new),
`web/src/ui/common/LogChip.tsx`, `web/src/ui/common/LogChip.module.css`, `web/src/ui/library/ExerciseDetail.tsx`,
`web/src/ui/library/ExerciseDetail.module.css`
**Reads:** `.claude/plans/muscle-picker.md` (the spec — read it in full), `web/src/ui/common/theme.ts`,
`web/src/ui/common/theme.css`, `web/src/ui/common/LogLabel.tsx`, `seed/library.json` (seed muscle names)

**Goal:** implement `muscle-picker.md` exactly: grouped muscle chips on the exercise page, primary/secondary by
color via a new `LogChip` `tone` prop, no role text suffix.

**Acceptance:** as in `muscle-picker.md`, plus `npx eslint` clean on the written files and
`npm test -- test/domain/muscleRegions.test.ts` passing. Existing `LogChip` callers render unchanged (the new props
are optional).

**Out of scope:** Android, schema, Library list, Muscle detail screen, the tap cycle.

---

### R — Review

Give the reviewer: the shared rules, the contracts of T1–T8, `git diff --stat main...HEAD` (or working-tree
equivalent), and the architect's check results. Ask it to check: behaviour parity of NumberField, SortableList,
Chart, ColorEditor, Sheet against the deleted Svelte versions (`git show main:web/src/...`); effect dependency and
stale-closure bugs; leftover `:global`, `any`, `useMemo/useCallback`, long functions; that no repo export was renamed;
that the Settings screen matches `.claude/plans/settings-layout.md` (an intended change, not a parity break) and
every setting and action on it still works.

After R the architect also runs the settings-layout verification: `/settings` at 375 × 812 in `web-dev`, chips,
link rows, Custom…, stale-backup warning, export/import message, and a screenshot for the record.
