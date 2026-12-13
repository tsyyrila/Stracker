# Plan: Stracker web (PWA)

**Status:** done (local); phone install and hosting pending · **Profile:** lean

## Objective

Port Stracker to an installable, fully offline web app in `web/` that runs on iPhone (Safari 16.4+) and Android
(Chrome), with the same features as the Android app except the rest timer. The Android app stays unchanged.
Finished means: every screen in `ARCHITECTURE.md` works in a browser served from this PC (`npm run dev` /
`npm run preview` on localhost), data survives a reload, a backup exported from the Android app imports, and
`npm run check`, `npm test` and `npm run build` succeed in `web/`. Phone install and hosting come later.

## Approach

- Svelte 5 (runes) + Vite + TypeScript strict. Chosen for low input latency on the active-workout screen.
- **The database and all repositories run inside one Web Worker** on the official SQLite WASM build
  (`@sqlite.org/sqlite-wasm`, `opfs-sahpool` VFS, no COOP/COEP needed). Repositories use the synchronous
  worker API, so transactions are plain. The main thread calls repository functions through a typed RPC proxy
  (`api.sessions.finish(id)`), and the worker reports which tables each call wrote; `liveQuery` stores re-run
  only when one of their tables changed. This replaces Room `Flow`s.
- Repositories are plain modules under `src/repo/`; the worker dispatches to them by module name, so adding a
  function never touches a shared registry file. Each repository file has exactly one owner per wave.
- Tables and columns are those of Room schema 3 (`app/schemas/com.stracker.app.data.db.StrackerDatabase/3.json`),
  plus a `setting` key/value table. The web database has its own `PRAGMA user_version` (1); backups still carry
  `schemaVersion: 3` so they round-trip with the Android app.
- Rest timer removed. `rest_seconds` columns and the `defaultRestSeconds` / `restTimerEnabled` settings are
  kept and passed through backups, with no UI.
- Instant feel: inputs keep their own local value while focused and write on change; screens never reload
  wholesale; queries are narrow.
- Wave 0 pins the toolchain, dependencies and shared row types, so wave 1 can run three tasks in parallel.

## Shared rules (append to every task prompt)

- Read `ARCHITECTURE.md` (the specification) and the plan section of your task. Visual reference:
  `docs/mocks.html`. The Android sources under `app/src/main/java/com/stracker/app/` are the behaviour
  reference: port behaviour faithfully, but write idiomatic TypeScript/Svelte, not a transliteration.
- All web code lives under `web/`. Run npm commands from `web/`. Do not edit `package.json` dependencies after
  wave 0; if one is missing, say so in the report.
- Svelte 5 runes syntax (`$state`, `$derived`, `$props`, `$effect`, snippets), TypeScript strict, no `any`
  unless unavoidable.
- The rest timer is removed: no countdown, notifications, alarms, timer settings or rest pickers.
- Dark theme only. Never hardcode the accent: use the CSS custom properties from `src/ui/common/theme.css`
  (`--accent`, `--on-accent`, …). Numbers in monospace (`MonoText` / `.mono`). Flat log look: no cards.
- Weights are stored in kg; convert only for display and input via `src/domain/units.ts`.
- Mobile first: design for a 390 px wide viewport, touch targets at least 44 px, respect
  `env(safe-area-inset-*)`.
- Inputs: a field keeps its own local value while focused and is not overwritten by store updates; write to the
  repository on change/blur (or on each step-button press).
- Write only the files in your **Writes**. Other workers edit the rest of the tree at the same time. Errors in
  files outside your Writes belong to someone else: ignore them.
- Comments: only where the reason is not obvious. No authorship lines, no file headers, no AI attribution.
- No git commands that change state (no commit, add, stash, checkout, reset).
- Report in ten lines or fewer: what was built, what is unfinished or failing, anything you guessed. No diffs.
- (Wave 2) Screen layout from T3: a root renders `<div class="screen"><TopBar …/><div class="screen-body">…</div></div>`
  (global classes in `theme.css`). `TopBar` takes `title`, `onback?` and an `actions` snippet; the four main tab
  roots put `<MainActions />` in `actions`. `Icon` uses names from the map in `ui/common/Icon.svelte` (`IconName`);
  only T3 owned it, so in wave 2 import lucide icons directly from `@lucide/svelte` for names not in the map rather
  than editing `Icon.svelte`. Read each shared component's prop comment before use. `AppShell.svelte` hosts the
  routing and bottom nav; do not edit `ui/common/**`.

## Task graph

| ID | Task | Role | Model | Effort | Wave | Depends on | Writes | Why this tier | Status |
|----|------|------|-------|--------|------|------------|--------|---------------|--------|
| T0 | Scaffold, toolchain, shared types | developer | sonnet | — | 0 | — | `web/*` config, `web/index.html`, `web/src/main.ts`, `web/src/App.svelte` (stub), `web/src/db/types.ts`, `web/public/**` | settled stack, exact file list | done |
| T1 | Worker, SQLite, schema, seed, RPC, liveQuery, settings + library repos | senior-developer | sonnet | high | 1 | T0 | `web/src/db/**` (not `types.ts`), `web/src/repo/settings.ts`, `web/src/repo/library.ts`, `web/test/db/**` | worker/RPC/change tracking is new infrastructure, silent if wrong | done |
| T2 | Domain port, backup format logic, CSV parser, unit tests | developer | sonnet | — | 1 | T0 | `web/src/domain/**`, `web/src/backup/format.ts`, `web/test/domain/**` | pure port of tested Kotlin | done |
| T3 | App shell, router, theme, shared components, placeholders | developer | sonnet | high | 1 | T0 | `web/src/App.svelte`, `web/src/router.ts`, `web/src/ui/common/**`, `web/src/ui/*/​*Root.svelte` placeholders | UI foundations with a pinned contract | done |
| T4 | Workout and History | senior-developer | sonnet | high | 2 | T1–T3 | `web/src/ui/workout/**`, `web/src/ui/history/**`, `web/src/repo/sessions.ts`, `web/test/repo/sessions.test.ts` | core flow, rotation/instantiation rules, latency-critical | done |
| T5 | Programs, templates, Library | developer | sonnet | high | 2 | T1–T3 | `web/src/ui/program/**`, `web/src/ui/library/**`, `web/src/repo/templates.ts`, `web/src/repo/programs.ts`, `web/test/repo/programs.test.ts`; may add functions to `web/src/repo/library.ts` | settled rules, drag reorder | done |
| T6 | Stats, bodyweight, Settings, backup and CSV import | developer | sonnet | high | 2 | T1–T3 | `web/src/ui/stats/**`, `web/src/ui/settings/**`, `web/src/repo/stats.ts`, `web/src/repo/bodyweight.ts`, `web/src/repo/backup.ts`, `web/src/repo/csvImport.ts`, `web/test/repo/backup.test.ts` | settled rules, charts | done |
| R1 | Review whole port | code-reviewer | sonnet | — | 3 | T4–T6 | — | read-only | done |
| F1 | Fix review findings 1–6 | developer | sonnet | high | 4 | R1 | files named in the findings, `web/src/main.ts`, `web/src/ui/common/UpdatePrompt.svelte` | bugs with known causes | done |

No two tasks in one wave write the same file. T5 is the only wave-2 writer of `repo/library.ts`.

## Tasks

### T0 — Scaffold, toolchain, shared types

**Writes:** `web/package.json`, `web/package-lock.json`, `web/vite.config.ts`, `web/svelte.config.js`,
`web/tsconfig.json` (+ `tsconfig.node.json` if needed), `web/index.html`, `web/src/main.ts`, `web/src/App.svelte`,
`web/src/vite-env.d.ts`, `web/src/db/types.ts`, `web/public/**`, `web/.gitignore`, `.claude/launch.json` ·
**Reads:** `ARCHITECTURE.md`, `seed/library.json`

**Goal:** a building, testable Svelte 5 + Vite + TypeScript PWA skeleton with every dependency the port needs.

**Steps**

1. `web/package.json` (name `stracker-web`, private, `"type": "module"`), install latest stable:
   dependencies `svelte` (5), `@sqlite.org/sqlite-wasm`, `uplot`, `@lucide/svelte`;
   devDependencies `vite`, `@sveltejs/vite-plugin-svelte`, `typescript`, `svelte-check`, `@tsconfig/svelte`,
   `vitest`, `vite-plugin-pwa`, `jsdom`.
   Scripts: `dev` (`vite`), `build` (`vite build`), `preview` (`vite preview`),
   `check` (`svelte-check --tsconfig ./tsconfig.json`), `test` (`vitest run`).
2. `vite.config.ts`: svelte plugin; `base: './'`; `worker: { format: 'es' }`;
   `optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] }`; `server.fs.allow: ['..']` (the seed is imported
   from `../seed/library.json`); `resolve.alias` `$lib` → `src`; VitePWA with `registerType: 'prompt'`,
   `injectRegister: null`, workbox `globPatterns: ['**/*.{js,css,html,wasm,svg,png,json}']` and
   `maximumFileSizeToCacheInBytes` large enough for the sqlite `.wasm`; manifest: name/short_name `Stracker`,
   `display: 'standalone'`, `background_color` and `theme_color` `#121212`, `start_url: './'`, icons 192 and 512
   (PNG, plus maskable). Vitest: `test.environment: 'node'`, `include: ['test/**/*.test.ts']`.
3. Icons in `public/`: generate simple PNG icons (dark square, accent-blue "S" or barbell mark) with a small
   Node script you run once and do not keep, or hand-written SVG plus PNGs. `apple-touch-icon.png` 180 px too.
4. `index.html`: `lang="en"`, viewport `width=device-width, initial-scale=1, viewport-fit=cover`,
   `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` `black-translucent`,
   `theme-color`, apple-touch-icon link, title `Stracker`.
5. `src/main.ts` mounts `App.svelte` into `#app` with Svelte 5 `mount`. `App.svelte` is a stub showing
   "Stracker" (T3 replaces it).
6. `src/db/types.ts`: exactly the contract below.
7. `.claude/launch.json` at the repo root with two configurations: `web-dev` (`npm` `run dev -- --port 5173
   --strictPort`, cwd `web`, port 5173) and `web-preview` (`npm` `run preview -- --port 4173 --strictPort`,
   cwd `web`, port 4173). Format: `{ "version": "0.0.1", "configurations": [{ "name", "runtimeExecutable",
   "runtimeArgs", "cwd", "port" }] }`.
8. `web/.gitignore`: `node_modules`, `dist`, `dev-dist`.

**Contract** — `web/src/db/types.ts`, verbatim:

```ts
// Rows use the backup JSON field names (camelCase); SQL columns are the Room snake_case names.
// Instants are epoch milliseconds; dates are 'YYYY-MM-DD' strings.
export type ExerciseType = 'COMPOUND' | 'ISOLATION';
export type MuscleRole = 'PRIMARY' | 'SECONDARY';
export type WeightUnit = 'KG' | 'LB';
export type WeekStart = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';
export type E1rmFormulaId = 'EPLEY';

export interface MuscleGroup { id: number; name: string; archived: boolean }
export interface Exercise { id: number; name: string; notes: string; oneRmKg: number | null; archived: boolean; type: ExerciseType }
export interface ExerciseMuscle { exerciseId: number; muscleGroupId: number; role: MuscleRole }
export interface WorkoutTemplate { id: number; name: string; archived: boolean }
export interface TemplateExercise { id: number; templateId: number; exerciseId: number; position: number; restSeconds: number | null }
export interface TemplateSet { id: number; templateExerciseId: number; position: number; reps: number; percentOf1rm: number | null; isWarmup: boolean }
export interface Program { id: number; name: string; active: boolean; nextPosition: number; archived: boolean }
export interface ProgramSlot { id: number; programId: number; position: number; templateId: number }
export interface WorkoutSession { id: number; templateId: number | null; startedAt: number; finishedAt: number | null; localDate: string; notes: string }
export interface SessionExercise { id: number; sessionId: number; exerciseId: number; position: number; restSeconds: number | null }
export interface SetEntry { id: number; sessionExerciseId: number; position: number; weightKg: number | null; reps: number; rpe: number | null; isWarmup: boolean; isCompleted: boolean }
export interface BodyweightEntry { id: number; localDate: string; measuredAt: number; weightKg: number; note: string | null }

export interface Settings {
  unit: WeightUnit;
  highlightColor: string; // '#RRGGBB'
  weekStart: WeekStart;
  e1rmFormula: E1rmFormulaId;
  defaultRestSeconds: number; // kept for backup round-trip, no UI
  restTimerEnabled: boolean;  // kept for backup round-trip, no UI
  lastBackupAt: number | null; // epoch ms of the last export, web only, not in backups
}
export const DEFAULT_SETTINGS: Settings = {
  unit: 'KG', highlightColor: '#378ADD', weekStart: 'MONDAY', e1rmFormula: 'EPLEY',
  defaultRestSeconds: 120, restTimerEnabled: true, lastBackupAt: null,
};

export type TableName =
  | 'muscle_group' | 'exercise' | 'exercise_muscle' | 'workout_template' | 'template_exercise'
  | 'template_set' | 'program' | 'program_slot' | 'workout_session' | 'session_exercise'
  | 'set_entry' | 'bodyweight_entry' | 'setting';
```

**Acceptance**

- `npm run check`, `npm run build` and `npm test -- --passWithNoTests` succeed in `web/`
- `npm run dev` serves the stub on http://localhost:5173

**Out of scope**

- Any database, router, theme or screen code

### T1 — Worker, SQLite, schema, seed, RPC, liveQuery, settings + library repos

**Writes:** `web/src/db/**` except `types.ts`, `web/src/repo/settings.ts`, `web/src/repo/library.ts`,
`web/test/db/**` · **Reads:** `ARCHITECTURE.md` (Data model, Rules, Data safety),
`app/schemas/com.stracker.app.data.db.StrackerDatabase/3.json`, `app/src/main/java/com/stracker/app/data/db/**`,
`.../data/repo/LibraryRepository.kt`, `.../data/settings/**`, `seed/library.json`, `web/src/db/types.ts`

**Goal:** the database layer every screen builds on: SQLite in a worker, typed RPC, change notifications,
live query stores, schema with seed, and the settings and library repositories.

**Contract** (wave 2 and T3 compile against this)

```ts
// web/src/db/sqlite.ts — synchronous wrapper used by repositories (worker and tests)
export interface Db {
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[];
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): T | undefined;
  run(sql: string, params?: unknown[]): { changes: number; lastInsertRowid: number };
  tx<T>(fn: () => T): T; // nested calls join the outer transaction
}
// web/src/db/connection.ts
export function getDb(): Db;                // repositories call this
export function setDb(db: Db): void;        // worker startup and tests
export async function openMemoryDb(): Promise<Db>; // Node tests: migrated + seeded in-memory db
// web/src/db/client.ts — main thread
export const ready: Promise<void>;          // resolves when the worker opened, migrated and seeded the db
export const api: RepoApi;                  // api.<module>.<fn>(...args) => Promise<Awaited<ReturnType>>
export function liveQuery<T>(tables: TableName[], load: () => Promise<T>): import('svelte/store').Readable<T | undefined>;
```

- `RepoApi` is derived from the module types: `{ [M in keyof Repos]: { [F in keyof Repos[M]]: (...a) => Promise<Awaited<R>> } }`
  where `Repos` is a type-only map in `web/src/db/repos.ts`:
  `{ settings, library, templates, programs, sessions, bodyweight, stats, backup, csvImport }`, each
  `typeof import('../repo/<name>')`. The worker imports the same modules as namespaces and dispatches by
  `(module, fn)`. Create **empty stub modules** (`export {}`) for `templates`, `programs`, `sessions`,
  `bodyweight`, `stats`, `backup`, `csvImport` in `web/src/repo/` so the map compiles; wave 2 owners fill
  them. (These stubs are the only files outside your Writes you create.)
- Change tracking: `Db.run` records the table of each `INSERT INTO` / `UPDATE` / `DELETE FROM` /
  `INSERT OR REPLACE INTO` statement; after each RPC call the worker replies with the result and the set of
  written tables, and the client notifies every `liveQuery` subscribed to one of them. `liveQuery` loads on
  first subscribe, re-loads on a matching change, drops stale responses (only the latest load wins), and stops
  listening when the last subscriber leaves.
- Errors in a repository function reject the client promise with an `Error` carrying the message.
- Booleans are stored as 0/1 and returned as `boolean`; repositories map snake_case rows to the camelCase
  types in `types.ts`.
- `settings.ts`: `getSettings(): Settings`, `updateSettings(patch: Partial<Settings>): Settings`,
  `replaceSettings(s: Settings): void`. Stored in `setting(key TEXT PRIMARY KEY, value TEXT NOT NULL)` as JSON
  per key; missing keys fall back to `DEFAULT_SETTINGS`.
- `library.ts`: port `LibraryRepository` and `LibraryDao`: list/observe muscles and exercises (with archived
  flag filter), exercise with its muscle mapping, create, rename, set notes, set type, set 1RM (`setOneRm(id,
  kg | null)`), set mappings, archive/unarchive, delete returning `'deleted' | 'archived'` (archive when history
  or a template references the row), name uniqueness errors with a readable message. Include
  `ExerciseType.guess` usage on create via `web/src/domain/exerciseType.ts` (T2 writes it; import
  `guessExerciseType(name: string): ExerciseType` from there).

**Steps**

1. `sqlite.ts`: wrapper over the sqlite-wasm oo1 `DB` (and the same wrapper over an in-memory DB in Node).
2. `schema.ts`: DDL for every table, index and foreign key exactly as Room schema 3, plus the `setting`
   table; `PRAGMA foreign_keys = ON`. `migrations.ts`: ordered list keyed by `user_version`, version 1 =
   schema creation. Never drop data.
3. `seed.ts`: on first creation insert muscles and exercises from `seed/library.json` (import it via Vite
   JSON import `../../../seed/library.json`), exercise type from `guessExerciseType`.
4. `worker.ts`: open `opfs-sahpool` (`installOpfsSAHPoolVfs`), file `/stracker.db`; if OPFS is unavailable,
   reply with a clear error that the client exposes via `ready` rejecting. Call
   `navigator.storage.persist()` from the client on startup (best effort).
5. `client.ts`, `repos.ts`, RPC message types.
6. Settings and library repositories.
7. Vitest in `web/test/db/`: migration creates every table; seed inserts 15 muscles and 43 exercises once;
   change tracking reports the right tables; library delete-vs-archive; settings defaults and update.

**Acceptance**

- `npm run check` reports no errors in your Writes; `npm test -- test/db` passes
- In `npm run dev`, a temporary call from the browser console is not required; T3 wires the first real call

**Out of scope**

- Screens, theme, router (T3); session/template/program/stats/bodyweight/backup repositories (wave 2)

### T2 — Domain port, backup format logic, CSV parser, unit tests

**Writes:** `web/src/domain/**`, `web/src/backup/format.ts`, `web/test/domain/**` · **Reads:**
`ARCHITECTURE.md` (Derived statistics, Units, Theme, Time, Backup file format, Workout import from CSV),
`app/src/main/java/com/stracker/app/domain/**`, `.../data/backup/**`, `.../data/csvimport/CsvImporter.kt`,
`app/src/test/**`, `web/src/db/types.ts`

**Goal:** every pure calculation of the app in TypeScript, with the Android unit tests ported.

**Contract**

- One module per Kotlin domain package: `units.ts`, `e1rm.ts`, `weeklyLoad.ts`, `exerciseWeekly.ts`,
  `weekPicker.ts`, `bodyweightTrend.ts`, `chartRange.ts`, `exerciseType.ts`, `colors.ts`, `csvParser.ts`,
  `dates.ts` (local-date helpers: today as `YYYY-MM-DD` in local time, add days, start of week for a
  `WeekStart`, parse/format). Skip `rest/**` (timer removed).
- Must exist with these exact signatures (others are your choice, mirroring the Kotlin names in camelCase):
  `guessExerciseType(name: string): ExerciseType`;
  `formatWeight(kg: number | null, unit: WeightUnit): string`; `parseWeight(text: string, unit: WeightUnit): number | null` (returns kg);
  `roundToStep(kg: number, unit: WeightUnit): number` (kg, rounded to 2.5 kg or 5 lb);
  `stepKg(unit: WeightUnit): number`; `formatVolume(kg: number): string`;
  `contrastOn(hex: string): '#000000' | '#FFFFFF'`.
- Inputs are plain data (rows from `types.ts` or small interfaces defined in the module), no DB access.
- `backup/format.ts`: the backup JSON types (`BackupFile` with ISO strings for instants), `BACKUP_FORMAT`,
  `CURRENT_BACKUP_SCHEMA = 3`, `parseBackup(text: string): BackupFile` (validate in full, upgrade v1/v2 → v3 the
  way `BackupManager` does, reject newer schema or wrong format with a readable `Error`),
  `rowsToBackup(...)`/`backupToRows(...)` converting instants between ISO strings and epoch ms, and
  `backupFileName(date: string)` → `stracker-backup-YYYY-MM-DD.json`. Settings field `lastBackupAt` is not
  written to the file.

**Steps**

1. Port each domain file and its tests (`app/src/test/**` → `web/test/domain/*.test.ts`), including the
   no-drift rule (225 lb entered shows 225 lb).
2. Backup format module with tests: parse a v3 sample, upgrade a v2 sample (types guessed), reject newer
   schema, round-trip rows → file → rows unchanged. `app/src/test/.../BackupV1Test.kt` and `BackupV2Test.kt`
   hold sample files.
3. CSV parser with the Android tests ported (separator detection, decimal comma, `D.M.YYYY`).

**Acceptance**

- `npm test -- test/domain` passes; `npm run check` reports no errors in your Writes

**Out of scope**

- Anything touching the database or UI

### T3 — App shell, router, theme, shared components, placeholders

**Writes:** `web/src/App.svelte`, `web/src/router.ts`, `web/src/ui/common/**`,
`web/src/ui/{workout,history,program,stats,library,settings}/*Root.svelte` (placeholders) · **Reads:**
`ARCHITECTURE.md` (Theme, Look, Screens, System bars), `docs/mocks.html`,
`app/src/main/java/com/stracker/app/ui/AppRoot.kt`, `.../ui/common/**`, `web/src/db/types.ts`

**Goal:** the app frame and the shared visual vocabulary every screen uses.

**Contract**

```ts
// web/src/router.ts — hash routing, e.g. #/history/42
export const route: import('svelte/store').Readable<{ path: string; segments: string[]; query: URLSearchParams }>;
export function navigate(path: string, opts?: { replace?: boolean }): void; // path like '/history/42'
export function back(fallback?: string): void; // history.back(), or navigate(fallback ?? '/workout') if no in-app history
```

- `App.svelte`: awaits `ready` from `web/src/db/client.ts` (T1, same wave — import it; until T1 lands the
  import may fail to resolve, that is expected) and shows a loading state, or a full-screen error message if it
  rejects (e.g. "This browser cannot store data offline. Use Safari 16.4+ or Chrome."). Maps the first segment
  to the feature root: `workout` → `ui/workout/WorkoutRoot.svelte`, `history` → `HistoryRoot`, `programs` →
  `ui/program/ProgramRoot.svelte`, `stats` → `StatsRoot`, `library` → `LibraryRoot`, `settings` →
  `SettingsRoot`; empty path → `/workout`. Each root receives `segments: string[]` (the segments after the
  first) as a prop and handles its own sub-routes and its own top bar.
- Bottom navigation (Workout, History, Programs, Stats) is shown only when the root's `segments` is empty;
  the current tab is highlighted with the accent.
- Theme: `web/src/ui/common/theme.css` defines the dark palette and `--accent`, `--accent-container`,
  `--on-accent`, `--radius: 6px`, mono and sans font stacks. `web/src/ui/common/theme.ts`:
  `applyTheme(hex: string)` sets the accent variables (text on accent from luminance). App subscribes to
  `liveQuery(['setting'], () => api.settings.getSettings())` and applies the color.
- Shared components in `web/src/ui/common/`, ported from `LogStyle.kt` and `Components.kt`: `MonoText`,
  `RuleBlock` (thin left rule, `active` prop), `LogRow`, `LogLabel`, `LogChip` (selected state),
  `PrimaryButton`, `QuietButton`, `StatTile`, `MiniBar`, plus `TopBar` (title, optional back button, actions
  snippet), `Icon` (wrapper over `@lucide/svelte`), `Sheet` (bottom sheet with backdrop, swipe-down or tap
  outside to close), `ConfirmDialog`, `TextPrompt` (dialog with a text field), `NumberField` (mono numeric
  input with optional − / + step buttons; `inputmode="decimal"`; keeps local text while focused; emits
  `onchange(text)`), `SearchPicker` (sheet with a search field over a list of `{ id, label, sublabel? }`),
  `EmptyState`. Props are your design; document each component's props in a short comment block at its top.
- Placeholder roots render `TopBar` with the feature name and "Coming soon".
- Settings and Library are opened from top-bar icons on the four main tabs; put the two icons in a small
  `MainActions.svelte` snippet component in `ui/common/` that the roots place in their `TopBar` actions.

**Steps**

1. Router, theme, App shell with bottom nav and safe-area insets.
2. Shared components matching the mocks' flat look.
3. Placeholder roots.

**Acceptance**

- `npm run check` reports no errors in your Writes (ignore unresolved `db/client` until T1 lands)
- In `npm run dev` at 390×844 the shell renders, tabs switch, Library and Settings open and Back returns

**Out of scope**

- Feature screens (wave 2), database code (T1)

### T4 — Workout and History

**Writes:** `web/src/ui/workout/**`, `web/src/ui/history/**`, `web/src/repo/sessions.ts`,
`web/test/repo/sessions.test.ts` · **Reads:** `ARCHITECTURE.md` (Rules, Starting a workout from a template,
Screens: Workout, History), `docs/mocks.html`, `app/src/main/java/com/stracker/app/ui/workout/**` (skip
`RestTimerBar.kt`), `.../ui/history/**`, `.../data/repo/SessionRepository.kt`, `.../data/db/dao/SessionDao.kt`,
`.../data/repo/ProgramRepository.kt` (advance/skip), `web/src/db/**`, `web/src/repo/library.ts`,
`web/src/domain/**`, `web/src/ui/common/**`, `web/src/router.ts`

**Goal:** logging workouts and browsing and editing history, with an instant feel.

**Context**

- Repositories run in the worker; call them from the UI via `api.sessions.*` and observe with `liveQuery`
  (see `web/src/db/client.ts`). Repository functions use `getDb()` and `db.tx` for multi-statement writes.
- `repo/programs.ts` is written by another task in this wave. For the rotation, read and update the `program`
  and `program_slot` tables directly inside `sessions.ts` (active program, slot at `next_position`, advance
  with wrap-around on finish when the session's template equals that slot's template, `skip()`).
- Templates are read directly from `workout_template`, `template_exercise`, `template_set` in `sessions.ts`
  for instantiation; do not import `repo/templates.ts`.
- Routes: `/workout` (home: week strip, next template card with its exercises and sets, Skip, last-session
  line, other templates list, freestyle), `/workout/active` (the in-progress session), `/history` (sessions
  grouped by year, collapsed until tapped), `/history/<id>` (detail with tiles, edit, delete). Editing a past
  session reuses the session editor without "Last:" lines.
- No rest timer: ticking a set only marks it complete.

**Steps**

1. `sessions.ts`: everything `SessionRepository`/`SessionDao` do minus the timer: start from template (weight
   rules, fallback to last session's same set number, isolation rules), start freestyle, observe in-progress
   session with exercises and sets, add/remove/replace/reorder exercises, add/remove sets, update set fields,
   toggle complete/warmup, finish (delete uncompleted sets, advance rotation), discard, delete session, last
   performance per exercise and set number, history list with set count and volume, session detail.
2. Workout screens with the session editor: fast set rows (weight and reps `NumberField`s with step buttons,
   RPE toggle per exercise card, tick button), elapsed-time clock in the top bar, exercise picker via
   `SearchPicker`.
3. History screens.
4. `web/test/repo/sessions.test.ts` against `openMemoryDb()`: instantiation weights and fallback, finish
   deletes uncompleted sets and advances the rotation with wrap-around, skip.

**Acceptance**

- `npm run check` no errors in your Writes; `npm test -- test/repo/sessions` passes
- In `npm run dev`: start freestyle, add an exercise, log and tick sets, finish; it appears in History; reload
  keeps an in-progress workout

**Out of scope**

- Template and program editing (T5), stats (T6)

### T5 — Programs, templates, Library

**Writes:** `web/src/ui/program/**`, `web/src/ui/library/**`, `web/src/repo/templates.ts`,
`web/src/repo/programs.ts`, `web/test/repo/programs.test.ts`; may add functions to `web/src/repo/library.ts` ·
**Reads:** `ARCHITECTURE.md` (Rules, Screens: Programs, Library), `docs/mocks.html`,
`app/src/main/java/com/stracker/app/ui/program/**`, `.../ui/library/**`, `.../data/repo/TemplateRepository.kt`,
`.../data/repo/ProgramRepository.kt`, `.../data/db/dao/TemplateDao.kt`, `.../data/db/dao/ProgramDao.kt`,
`web/src/db/**`, `web/src/domain/**`, `web/src/ui/common/**`, `web/src/router.ts`

**Goal:** the program rotation, template editor and exercise/muscle library.

**Context**

- Call repositories via `api.templates.*`, `api.programs.*`, `api.library.*`; observe with `liveQuery`.
- Routes: `/programs` (tabs Rotation and Templates), `/programs/template/<id>` (editor),
  `/programs/program/<id>` if multiple programs need editing, `/library` (tabs Exercises and Muscles, split
  compound/isolation, Show archived), `/library/exercise/<id>`, `/library/muscle/<id>`.
- Isolation exercises in templates: sets and one reps value, no percentages, rest null (enforce in
  `templates.ts`, clean older rows when opened). `rest_seconds` stays in the schema but has no UI.
- Rotation marker rules on reorder/remove are in `ARCHITECTURE.md` and `ProgramRepository.kt`. The
  advance-on-finish and skip logic also lives in `sessions.ts` (another task); keep `programs.ts` consistent
  with the same rule: wrap after the last slot.
- Reorder: drag handles with pointer events (works with touch), plus a long-press-free fallback of up/down
  buttons if drag is impractical in a list.
- Template editor shows each set's resulting weight from the exercise 1RM via `roundToStep` and
  `formatWeight`, sets folded to a one-line summary until tapped. Planned sets per muscle for one full cycle
  on the rotation tab.

**Steps**

1. `templates.ts`, `programs.ts` (CRUD, duplicate, reorder, one active program, archive vs delete).
2. Program and template screens.
3. Library screens (any extra queries go into `library.ts`).
4. `web/test/repo/programs.test.ts`: marker stays on the same template when slots are reordered or removed.

**Acceptance**

- `npm run check` no errors in your Writes; `npm test -- test/repo/programs` passes
- In `npm run dev`: create a template with ramping percentages, put it in the rotation, set a 1RM, and the
  Workout tab offers it

**Out of scope**

- Workout logging (T4), 1RM list in Settings (T6)

### T6 — Stats, bodyweight, Settings, backup and CSV import

**Writes:** `web/src/ui/stats/**`, `web/src/ui/settings/**`, `web/src/repo/stats.ts`,
`web/src/repo/bodyweight.ts`, `web/src/repo/backup.ts`, `web/src/repo/csvImport.ts`,
`web/test/repo/backup.test.ts` · **Reads:** `ARCHITECTURE.md` (Derived statistics, Units, Theme, Data safety,
Backup file format, Workout import from CSV, Screens: Stats, Settings), `docs/mocks.html`,
`app/src/main/java/com/stracker/app/ui/stats/**`, `.../ui/settings/**`, `.../data/repo/StatsRepository.kt`,
`.../data/repo/BodyweightRepository.kt`, `.../data/backup/BackupManager.kt`, `.../data/csvimport/**`,
`.../data/db/dao/StatsDao.kt`, `.../data/db/dao/BackupDao.kt`, `web/src/db/**`, `web/src/repo/library.ts`,
`web/src/repo/settings.ts`, `web/src/domain/**`, `web/src/backup/format.ts`, `web/src/ui/common/**`,
`web/src/router.ts`

**Goal:** all statistics screens, bodyweight log, settings, 1RM list, backup export/import and CSV import.

**Context**

- Call repositories via `api.*`; observe with `liveQuery`. Domain calculators are in `web/src/domain/`.
- Charts with `uplot` in a reusable `web/src/ui/stats/Chart.svelte` (line with points, bars), themed with the
  accent, resizing with the container, touch friendly.
- Routes: `/stats` (tabs e1RM, Weekly load, Bodyweight), `/settings`, `/settings/one-rm`,
  `/settings/csv-import`.
- Settings: unit, highlight color (swatches, hex field, R/G/B fields kept in sync, inline validation), week
  start, e1RM formula, backup export and import, CSV import, a link to the 1RM list. No rest timer settings.
  Show "Last backup: <date>" and a warning line when there is none in 14 days.
- Export: build the file in the worker (`backup.ts` → `exportBackup(): string` JSON text, also sets
  `lastBackupAt`), then on the main thread share it with `navigator.share({ files })` when
  `navigator.canShare` allows, otherwise download via an object URL. Import: `<input type="file"
  accept=".json,application/json">`, read text, confirm ("replaces all data"), `api.backup.importBackup(text)`
  validates in full and replaces everything in one `db.tx`, keeping `lastBackupAt`.
- CSV import: parse in the worker, preview unknown exercise names (create new or map to existing), then
  commit in one transaction; duplicates skipped (see `ARCHITECTURE.md`).

**Steps**

1. `stats.ts`, `bodyweight.ts`, `backup.ts`, `csvImport.ts`.
2. Stats screens (e1RM with compound/isolation exercise picker and range chips below the chart; Weekly load
   with week title opening a calendar to jump weeks, muscle bars, trend, Exercise mode; Bodyweight log with
   range and axis-scale options and an entry list).
3. Settings, 1RM list (compound/isolation switch, search, estimate beside each, Adopt, Adopt all, Clear all),
   CSV import screen.
4. `web/test/repo/backup.test.ts`: export → import round-trip leaves every table identical; importing the
   v2 sample works.

**Acceptance**

- `npm run check` no errors in your Writes; `npm test -- test/repo/backup` passes
- In `npm run dev`: log a bodyweight, change the highlight color (whole UI follows), export a backup and
  import it again

**Out of scope**

- Workout logging (T4), templates/programs/library (T5)

### R1 — Review whole port

Check each task's acceptance criteria against the code, that `web/src/db/client.ts` RPC and `liveQuery` are
used consistently, that rotation rules agree between `sessions.ts` and `programs.ts`, that no rest-timer
remnants exist, that backups keep the rest fields, and that every screen in `ARCHITECTURE.md` exists. The
architect passes build and test results.
