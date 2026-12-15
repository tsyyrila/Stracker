# Plan: Rewards unlocked by level

**Status:** done · **Profile:** lean (senior tasks on `sonnet` at effort `high`, reviewer `sonnet` once at the end)

## Objective

Give the level a purpose. Every few levels something opens: titles, gear for the logo squirrel, metal finishes,
themes, bonus views, weekly quests and advanced default programs. The next reward is always named on the Workout
tab, and a level road lists them all. Streak freezes and lifetime milestones join the progress system for everyone.
Finished means: every task below is done, `npm test`, `npm run lint`, `npm run typecheck` and `npm run build` pass in
`web/`, and the screens are checked in the browser at 375 px.

## Approach

- **Never gate the log or take anything away.** Logging, history, programs, statistics, backup and the free highlight
  colour picker stay open. Rewards add on top.
- **Derived.** What is unlocked is a pure function of the level (`domain/rewards.ts`). Only what the user equips is
  stored, in `setting` (and so in backups); an equipped item above the current level falls back silently.
- **No feedback loops.** The level depends on XP, so nothing that earns XP may be unlocked by the displayed level:
  - Streak freezes are earned from the streak itself (one per 8 qualified weeks, at most 2 banked) for everyone.
  - Lifetime milestones are achievements for everyone, not a level reward.
  - Weekly quests (which earn XP) are gated by the *running workout-only* level at the start of each week inside
    `walk()`, which never includes quest, achievement or milestone XP, and only from `QUESTS_START = 2026-12-14`
    so importing old history earns no quest XP.
- **Metal finishes instead of locked colours.** The colour picker already allows any colour, so the tier rewards are
  finishes: a metallic gradient on the level bar, goal segments and primary buttons.
- **Programs.** 5/3/1 Boring But Big (20), Texas Method (30) and Smolov Jr. (50) are new bundled programs, listed
  with a lock until their level; the existing defaults stay open.
- Three waves: engine and data, then art/themes/extras, then the screens that tie them together. Docs last.

### Reward catalog (pinned; `domain/rewards.ts` implements exactly this)

| Level | id | kind | ref | name |
|---|---|---|---|---|
| 1 | title-rookie | title | rookie | Rookie |
| 3 | outfit-headband | outfit | headband | Headband |
| 5 | title-regular | title | regular | Regular |
| 8 | finish-bronze | finish | bronze | Bronze finish |
| 8 | outfit-wraps | outfit | wraps | Wrist wraps |
| 10 | view-heatmap | view | heatmap | Training calendar |
| 10 | title-lifter | title | lifter | Lifter |
| 12 | quests | quests | quests | Weekly quests |
| 12 | outfit-belt | outfit | belt | Lifting belt |
| 15 | finish-silver | finish | silver | Silver finish |
| 15 | view-records | view | records | Record timeline |
| 18 | outfit-sleeves | outfit | sleeves | Knee sleeves |
| 20 | view-share | view | share | Share card |
| 20 | program-531-bbb | program | 531-bbb | 5/3/1 Boring But Big |
| 20 | title-iron | title | iron | Iron |
| 25 | finish-gold | finish | gold | Gold finish |
| 25 | outfit-singlet | outfit | singlet | Singlet |
| 25 | view-year | view | year | Year in review |
| 30 | theme-terminal | theme | terminal | Terminal theme |
| 30 | program-texas-method | program | texas-method | Texas Method |
| 30 | title-steel | title | steel | Steel |
| 35 | outfit-chalk | outfit | chalk | Chalk |
| 40 | finish-titanium | finish | titanium | Titanium finish |
| 45 | theme-amoled | theme | amoled | AMOLED black |
| 50 | program-smolov-jr | program | smolov-jr | Smolov Jr. |
| 50 | title-titan | title | titan | Titan |
| 60 | outfit-goldbelt | outfit | goldbelt | Gold belt |
| 75 | finish-purple | finish | purple | Purple finish |
| 75 | title-legend | title | legend | Legend |
| 90 | outfit-cape | outfit | cape | Cape |
| 100 | outfit-crown | outfit | crown | Crown |
| 100 | theme-gold | theme | gold | Gold on black |
| 100 | title-flying-squirrel | title | flying-squirrel | Flying Squirrel |

## Task graph

| ID | Task | Role | Model | Effort | Wave | Depends on | Writes | Why this tier | Status |
|----|------|------|-------|--------|------|------------|--------|---------------|--------|
| T1 | Freezes and weekly quests in the progress engine | senior-developer | sonnet | high | 1 | — | `domain/progress.ts`, `domain/quests.ts`, `repo/progress.ts`, `repo/quests.ts`, `db/client.ts`, `db/dispatch.ts`, `db/repos.ts`, tests | XP/level loop and determinism; silent if wrong | done |
| T2 | Reward catalog and equip settings | developer | sonnet | — | 1 | — | `domain/rewards.ts`, `db/types.ts`, `repo/settings.ts`, `backup/format.ts`, tests | catalog pinned, settings pattern exists | done |
| T3 | Three advanced programs, level-gated | developer | sonnet | — | 1 | — | `seed/programs/*.json` (new), `repo/programLibrary.ts`, `ui/program/DefaultPrograms.tsx`, `ui/program/DefaultsSection.*`, tests | data entry plus a small gate along an existing seam | done |
| T4 | Squirrel outfits and avatar | senior-developer | sonnet | high | 2 | T2 | `ui/stats/LiftArt.tsx`, `ui/rewards/SquirrelAvatar.tsx` (new), tests | pixel art design judgement | done |
| T5 | Themes and metal finishes | developer | sonnet | — | 2 | T2 | `ui/common/theme.ts`, `ui/common/theme.css`, `ui/common/AppShell.tsx`, existing `*.module.css` (colour vars only), tests | settled design, CSS variables | done |
| T6 | Lifetime milestones and bonus views | senior-developer | sonnet | high | 2 | T1 | `domain/milestones.ts`, `repo/milestones.ts`, `repo/extras.ts`, `repo/progress.ts`, `db/client.ts`, `db/dispatch.ts`, `db/repos.ts`, `ui/rewards/extras/*` (new), tests | several queries plus XP integration | done |
| T7 | Rewards screens: level road, wardrobe, share card | developer | sonnet | — | 3 | T2, T4, T5, T6 | `ui/rewards/*` except `extras/`, `ui/common/AppShell.tsx`, `ui/stats/AchievementsTab.tsx` | contracts pinned | done |
| T8 | Workout header, quests card, unlock cards | developer | sonnet | — | 3 | T1, T2, T4, T6 | `ui/workout/WeekProgress.*`, `ui/workout/WorkoutHome.*`, `ui/workout/QuestsCard.*` (new), `ui/workout/ActiveWorkout.tsx`, `ui/stats/celebration.ts`, `ui/stats/CelebrationHost.*` | contracts pinned | done |
| T9 | Docs | junior-developer | haiku | — | 4 | T1–T8 | `ARCHITECTURE.md`, `README.md`, this file's Status | text only | done |

No two tasks in one wave write the same file. All paths under `web/src/` unless they start with `seed/` or are docs.

## Tasks

Common rules for every task (repeat to the worker as part of the block):
- Repo: `C:\Work\Priv\Stracker`, web app in `web/` (React 19, Vite, TypeScript, CSS Modules, SQLite WASM in a worker,
  repositories in `src/repo` called from the UI through `api` in `src/db/client.ts`, pure rules in `src/domain`).
  Read `ARCHITECTURE.md` (Scope, Achievements, Derived statistics, Screens) and `.claude/plans/level-unlocks.md`
  (Approach and Reward catalog) first.
- Comments short, only the non-obvious why. Match existing patterns (`MonoText`, `LogLabel`, `TopBar`,
  `useLiveQuery(tables, fn, deps)`, `showToast`). No new dependencies.
- Keep each file's line endings (some are CRLF in the working tree).
- Do not run `npm run dev` or start servers. Do not commit, stage or push. Leave `option-g-squirrel-detailed.svg` alone.
- Any authorship field carries `T. Syyrilä`, never Claude or AI attribution.
- Done means `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` pass in `web/`. Report in ten lines
  or fewer: files changed, decisions you made, check results.

### T1 — Freezes and weekly quests in the progress engine

**Writes:** `web/src/domain/progress.ts`, `web/src/domain/quests.ts` (new), `web/src/repo/progress.ts`,
`web/src/repo/quests.ts` (new), `web/src/db/client.ts`, `web/src/db/dispatch.ts`, `web/src/db/repos.ts`,
`web/test/domain/progress.test.ts`, `web/test/domain/quests.test.ts` (new), `web/test/repo/progress.test.ts`,
`web/test/repo/quests.test.ts` (new) · **Reads:** `web/src/repo/achievements.ts`, `web/src/domain/dates.ts`,
`web/src/domain/weeklyLoad.ts`, `web/src/repo/stats.ts`, `.claude/plans/streaks-and-levels.md`

**Goal:** streak freezes inside `walk()`, and three derived weekly quests that earn XP from level 12.

**Context**

`walk()` in `domain/progress.ts` steps week by week from the first session to the current week, keeps the streak,
awards each session `round(base × multiplier)`. `computeProgress(sessions, today, bonusXp)` adds achievement XP.
`repo/progress.ts` has `getProgress()` and `getSessionAward(sessionId)` which walks the level step by step: workout,
then each new achievement (`getNewAchievements`).

**Freezes.** Counter `qualifiedSinceEarn` and `banked` (0–2). For each finished week (before the current week):
qualified → `streak++`, `qualifiedSinceEarn++`, and when it reaches `FREEZE_EVERY_WEEKS = 8` → `banked =
min(MAX_FREEZES = 2, banked + 1)` and reset the counter. Not qualified → if `banked > 0`, `banked--` and the streak
stays as it was (it neither grows nor resets); else `streak = 0`. Empty weeks between sessions are walked as now, so
a long break spends the freezes and then resets. The current running week never spends a freeze.

**Quests.** `QUESTS_LEVEL = 12`, `QUESTS_START = '2026-12-14'` (a Monday). A week has quests when it starts on or
after `QUESTS_START` and the *running workout-only* level at the start of that week, `levelForXp(sum of session XP
of earlier weeks)` from `walk()`, is at least 12. Never use achievement, milestone or quest XP for this gate.

Three quests per week, picked from this pool by a deterministic hash of the week's start date (e.g. FNV-1a of the
string; take templates in hashed order, skip ones whose parameters cannot be resolved, stop at three). Parameters
come only from data *before* the week (the previous 4 weeks) and the exercise 1RMs, so quests do not change while
the week runs. Progress and completion use the week's finished sessions (completed, non-warmup sets) and
bodyweight entries.

| id | text | parameter | done when | XP |
|---|---|---|---|---|
| `muscle-sets` | "8 sets for {Muscle}" | a muscle trained as primary in the previous 4 weeks, picked by hash | ≥ 8 working sets of exercises with that muscle as primary | 150 |
| `weekday` | "Train on {Weekday}" | Tuesday–Saturday by hash | a training day on that weekday | 150 |
| `heavy` | "A {Lift} set at 85% of 1RM" | a lift among Squat, Bench press, Deadlift, Overhead press with `one_rm_kg` set, by hash | a working set ≥ 0.85 × 1RM | 250 |
| `five-days` | "Train on 5 days" | — | 5 training days | 300 |
| `more-sets` | "{N} working sets" | N = max(20, round(1.1 × average weekly working sets of the previous 4 weeks)) | working sets ≥ N | 200 |
| `volume` | "Move {T} t" | T = round to 0.5 of 1.1 × average weekly tonnage (weight × reps of working sets) of the previous 4 weeks; skip if that is 0 | tonnage ≥ T × 1000 | 250 |
| `bodyweight` | "Log your bodyweight 3 times" | — | 3 bodyweight entries dated in the week | 150 |

**Contract**

```ts
// domain/progress.ts
export const FREEZE_EVERY_WEEKS = 8;
export const MAX_FREEZES = 2;
export interface Progress { /* existing fields */ freezes: number /* banked now */ }
// walk() also exposes, per week start, the running workout-only XP before that week (for the quest gate).

// domain/quests.ts
export const QUESTS_LEVEL = 12;
export const QUESTS_START = '2026-12-14';
export type QuestId = 'muscle-sets' | 'weekday' | 'heavy' | 'five-days' | 'more-sets' | 'volume' | 'bodyweight';
export interface Quest { id: QuestId; text: string; xp: number; target: number; value: number; done: boolean }

// repo/quests.ts
export interface WeekQuests { weekStart: string; unlocked: boolean; quests: Quest[] } // quests empty when locked
export function getWeekQuests(): WeekQuests;   // the current week
export function getQuestXp(): number;          // XP of every done quest in every eligible week

// repo/progress.ts
export interface SessionAward {
  xp: number; multiplier: number; level: number; leveledUp: boolean;
  achievements: (Achievement & { level: number; leveledUp: boolean })[];
  quests: { text: string; xp: number; level: number; leveledUp: boolean }[]; // done with this session, not without
  levelBefore: number; // level before this session's workout XP
  levelAfter: number;  // level after everything this session earned
}
```

`getProgress()` total XP = workout XP + achievement XP + quest XP. `getSessionAward` walks: workout, achievements,
then quests. `client.ts`: `quests: bindModule('quests')(['getWeekQuests'])`, registered in `dispatch.ts` and
`repos.ts` like `achievements`.

**Steps**

1. Freezes in `walk()`; `freezes` on `Progress`; tests: earning at 8, cap at 2, spending on a short week and on
   empty weeks, streak unchanged on a frozen week, the running week never spends one.
2. `domain/quests.ts` pure: pick and evaluate from plain inputs; tests for determinism, skipping unresolvable
   templates, each completion rule, and the gate (before `QUESTS_START`, below level 12).
3. `repo/quests.ts` queries and `getQuestXp`; add to `getProgress` and `getSessionAward`; repo tests including a
   session that completes a quest and a backup round trip giving the same quests and XP.

**Acceptance**

- Contract signatures exactly as above; all checks pass; existing progress and achievement tests still pass.

**Out of scope**

- Any UI (T8), milestones (T6), the reward catalog (T2).

### T2 — Reward catalog and equip settings

**Writes:** `web/src/domain/rewards.ts` (new), `web/src/db/types.ts`, `web/src/repo/settings.ts`,
`web/src/backup/format.ts`, `web/test/domain/rewards.test.ts` (new), `web/test/db/settings.test.ts`,
`web/test/domain/backupFormat.test.ts` · **Reads:** `web/src/domain/progress.ts` (`xpForLevel`), `web/src/repo/backup.ts`

**Goal:** the catalog from the plan's "Reward catalog" table, and four new settings for what is equipped.

**Contract**

```ts
// domain/rewards.ts
export type RewardKind = 'title' | 'outfit' | 'finish' | 'theme' | 'view' | 'quests' | 'program';
export type TitleId = 'rookie' | 'regular' | 'lifter' | 'iron' | 'steel' | 'titan' | 'legend' | 'flying-squirrel';
export type OutfitId = 'headband' | 'wraps' | 'belt' | 'sleeves' | 'singlet' | 'chalk' | 'goldbelt' | 'cape' | 'crown';
export type FinishId = 'bronze' | 'silver' | 'gold' | 'titanium' | 'purple';
export type ThemeId = 'default' | 'terminal' | 'amoled' | 'gold';
export type ViewId = 'heatmap' | 'records' | 'share' | 'year';
export interface Reward { id: string; level: number; kind: RewardKind; ref: string; name: string; description: string }
export const REWARDS: readonly Reward[];          // the table, in level order; write a one-line description each
export function rewardsUpTo(level: number): Reward[];
export function rewardsBetween(fromExclusive: number, toInclusive: number): Reward[];
export function nextRewardLevel(level: number): { level: number; rewards: Reward[] } | null;
export function rewardLevel(kind: RewardKind, ref: string): number; // Infinity if unknown
export function isUnlocked(level: number, kind: RewardKind, ref: string): boolean;
/** `belt` and `goldbelt` exclude each other; the later one in the list wins. */
export const EXCLUSIVE_OUTFITS: readonly OutfitId[][]; // [['belt', 'goldbelt']]
export interface Equipped { title: TitleId; outfits: OutfitId[]; finish: FinishId | null; theme: ThemeId }
/** Drops anything above `level`; falls back to rookie, no outfits, no finish, default theme. */
export function resolveEquipped(settings: Pick<Settings, 'title' | 'outfits' | 'finish' | 'theme'>, level: number): Equipped;

// db/types.ts Settings gains (defaults in DEFAULT_SETTINGS):
title: TitleId;            // 'rookie'
outfits: OutfitId[];       // []
finish: FinishId | null;   // null
theme: ThemeId;            // 'default'
```

Validators in `repo/settings.ts` accept only known ids (`outfits`: an array of known ids, duplicates removed).
`backup/format.ts`: decode the four as optional with the defaults (old backups stay valid) and encode them;
`BackupSettings` keeps omitting `lastBackupAt` only. Import types from `domain/rewards.ts` into `db/types.ts`
(type-only import) or define the id unions in `db/types.ts` and re-export them from `domain/rewards.ts`; either is
fine as long as `domain/rewards.ts` exports them.

**Acceptance**

- Catalog equals the plan's table (test the levels and ids); `rewardsBetween(14, 15)` gives silver finish and record
  timeline; `resolveEquipped` falls back above-level items; settings and backup round trips keep the new keys; an old
  backup without them imports with defaults. All checks pass.

**Out of scope**

- Any UI or art (T4, T5, T7, T8).

### T3 — Three advanced programs, level-gated

**Writes:** `seed/programs/531-bbb.json`, `seed/programs/texas-method.json`, `seed/programs/smolov-jr.json` (new),
`web/src/repo/programLibrary.ts`, `web/src/ui/program/DefaultPrograms.tsx`, `web/src/ui/program/DefaultsSection.tsx`,
`web/src/ui/program/DefaultsSection.module.css`, `web/test/repo/programLibrary.test.ts` · **Reads:**
`seed/programs/candito-6-week.json`, `seed/programs/stronglifts-5x5.json`, `seed/programs/pplul.json`,
`.claude/plans/full-programs.md` (JSON format), `web/src/repo/progress.ts` (`getProgress`)

**Goal:** add the three programs to the bundled library, each opening at a level.

**Context**

The JSON format (`LibraryBlock` / `LibraryRotation` in `repo/programLibrary.ts`; set fields `count`, `reps`,
`repsMax`, `amrap`, `rpe`, `optional`, `percent`, `stepOffset`). Exercise names must exist in `seed/library.json`.
Write accurate, generally known versions with a `notes` text explaining how to run each (like the existing files):
- **5/3/1 Boring But Big** (key `531-bbb`, BLOCK, 4 weeks × 4 days: Overhead press, Deadlift, Bench press, Squat
  days). Main lift weeks: 65/75/85% ×5 (last set AMRAP), 70/80/90% ×3 (last AMRAP), 75/85/95% 5/3/1+ (last AMRAP),
  deload 40/50/60% ×5. Then 5×10 @ 50% of the same lift, plus an assistance exercise (e.g. chin-up/row/leg curl)
  5×10. Note that the program's training max is 90% of the 1RM (the block's training-max percentage field).
- **Texas Method** (key `texas-method`, ROTATION, 3 labelled days): Volume day (Squat 5×5 @ 90% of the 5RM-based
  max, i.e. about 81%; Bench or press 5×5; Deadlift 1×5), Recovery day (Squat 2×5 @ ~65%, Overhead press 3×5,
  chin-ups), Intensity day (Squat 1×5 at a new 5RM ~90%, Bench 1×5, Power clean or barbell row). Use percentages of
  the 1RM and explain in notes.
- **Smolov Jr.** (key `smolov-jr`, BLOCK, 3 weeks × 4 days, Squat): 6×6 @ 70%, 7×5 @ 75%, 8×4 @ 80%, 10×3 @ 85%;
  week 2 the same with `stepOffset: 1` (+2.5 kg), week 3 with `stepOffset: 2` (+5 kg). Notes: a bench variant is
  common; add 5–10 kg a week in the original.

`LibraryProgramInfo` gains `minLevel: number` (1 for existing programs; 20, 30, 50 for the new ones; keep the levels
in one map in `programLibrary.ts`). `addFromLibrary(key)` throws `Error('Unlocks at level N')` when
`getProgress().level < minLevel`. `DefaultPrograms` loads the level with
`useLiveQuery(['workout_session', 'set_entry', 'session_exercise', 'exercise'], () => api.progress.getProgress(), [])`
and shows locked items dimmed with a lock and "Level N" instead of the add action. Extend `DefaultsSection` with an
optional per-item `lockedLabel?: string` for that.

**Acceptance**

- `listLibraryPrograms()` lists six programs with `minLevel`; adding a locked one throws, an unlocked one creates a
  program whose days and sets match the JSON (test one day of each). All checks pass.

**Out of scope**

- The reward catalog (T2) — it already references keys `531-bbb`, `texas-method`, `smolov-jr`; use those keys.

### T4 — Squirrel outfits and avatar

**Writes:** `web/src/ui/stats/LiftArt.tsx`, `web/src/ui/rewards/SquirrelAvatar.tsx` (new),
`web/test/ui/liftArt.test.ts` (new) · **Reads:** `web/src/domain/rewards.ts` (`OutfitId`, `EXCLUSIVE_OUTFITS`),
`docs/logo/banner.svg`, `web/src/ui/stats/AchievementsTab.tsx`, `web/src/ui/stats/CelebrationHost.tsx`

**Goal:** draw the nine outfits on the logo squirrel in every pose, and a standing avatar.

**Context**

`LiftArt` draws figures as 24-wide ASCII rows on a 48 × 30 canvas with a palette map and builds one SVG path per
colour. Add outfit overlays applied after the figure (and the cape before it, behind). Make overlays work for every
pose by anchoring to rows found in each figure (e.g. add per-figure anchors: forehead row, waist row, wrist cells,
knee rows) rather than hard-coding one pose. Looks: headband red band across the forehead with a tail; wrist wraps
white on the hands; lifting belt brown band at the waist with a gold buckle; knee sleeves dark grey on the knees;
singlet blue over the torso; chalk a few white specks around the hands and a small puff; gold belt gold band;
cape red behind the body widening downwards; crown gold above the head between the ears. `EXCLUSIVE_OUTFITS`: if
both belts are passed, draw the later one only.

**Contract**

```tsx
export function LiftArt(props: { lift: Lift; weightKg: number /* or the current prop set */; outfits?: OutfitId[]; className?: string }): JSX.Element;
export function SquirrelAvatar(props: { outfits: OutfitId[]; size: number /* css px width */; className?: string }): JSX.Element;
```

Keep `LiftArt`'s existing props unchanged and add only `outfits?` (default none, so existing callers keep their
art). The avatar is the standing squirrel (the deadlift figure without bar and plates) on a 24 × 30 grid, pixelated
scaling, dark rounded background left to the caller.

**Steps**

1. Anchors and overlays in `LiftArt.tsx`; export a pure `outfitGrid(...)` or similar helper so the test can check
   that each outfit changes some cells for each pose and that the two belts are exclusive.
2. `SquirrelAvatar.tsx` reusing the same overlay code (export it from `LiftArt.tsx` rather than duplicating).
3. Render all poses × outfits to a static HTML file in
   `C:\Users\InSolution\AppData\Local\Temp\claude\s\823431306304\scratchpad` (generate markup with node; scripts are
   blocked on local files) and check them by eye as well as you can.

**Acceptance**

- Existing achievement art unchanged without outfits; all checks pass; the report describes how each outfit looks.

**Out of scope**

- Where avatars are shown (T7, T8).

### T5 — Themes and metal finishes

**Writes:** `web/src/ui/common/theme.ts`, `web/src/ui/common/theme.css`, `web/src/ui/common/AppShell.tsx`, and in
existing `web/src/ui/**/*.module.css` files only colour values replaced by variables; `web/test/ui/theme.test.ts`
(new) · **Reads:** `web/src/domain/rewards.ts`, `web/src/ui/hooks/useSettings.ts`, `web/src/ui/common/MiniBar.*`,
`web/src/ui/common/PrimaryButton.*`, `web/src/ui/workout/WeekProgress.module.css`

**Goal:** apply the equipped theme and finish app-wide.

**Context and contract**

```ts
// theme.ts
export function applyTheme(highlightColor: string, theme?: ThemeId, finish?: FinishId | null): void;
```

AppShell computes `resolveEquipped(settings, level)` (level from
`useLiveQuery(['workout_session', 'set_entry', 'session_exercise', 'exercise', 'bodyweight_entry'], () => api.progress.getProgress(), [])`)
and calls `applyTheme(settings.highlightColor, equipped.theme, equipped.finish)`.

- Themes set CSS variables on `document.documentElement`: `--bg`, `--surface` (new, for cards/tiles/dialogs that
  today hard-code `#1a1a1a` / `#1c1c1c`), `--surface-variant`, `--on-surface`, `--on-surface-variant`,
  `--on-surface-faint`, `--outline`, `--outline-variant`. `default` = today's values (add `--surface: #1a1a1a` to
  `theme.css`). `terminal`: near-black green (`--bg #050806`, `--surface #0b130d`, `--surface-variant #13241a`), text
  `#d1fadf` / `#86efac` / `#4f7f5d`, outlines green-tinted, and it overrides the accent with `#22c55e`. `amoled`:
  `--bg #000`, `--surface #0a0a0a`, `--surface-variant #1a1a1a`, keeps the user's accent. `gold`: black surfaces,
  warm text, accent `#f2c14e`.
- Replace hard-coded `#1a1a1a` / `#1c1c1c` backgrounds in existing CSS modules with `var(--surface)`; nothing else.
- Finishes set `--accent-fill` to a metallic linear gradient of the tier colour (bronze `#cd7f32`, silver `#c3cad3`,
  gold `#f2c14e`, titanium `#7fb1c4`, purple `#a970ff`: light highlight, base, darker shade) and `data-finish` on
  `<html>`; without a finish `--accent-fill` is `var(--accent)`. Use `background: var(--accent-fill)` for the MiniBar
  fill, the filled week goal segments in `WeekProgress.module.css` and `PrimaryButton`. Add a slow sheen animation
  (background-position) disabled under `prefers-reduced-motion`.

**Acceptance**

- Unit test for `applyTheme` setting the variables per theme and finish (jsdom); all checks pass.

**Out of scope**

- Choosing themes in a UI (T7); `WeekProgress.tsx` (T8).

### T6 — Lifetime milestones and bonus views

**Writes:** `web/src/domain/milestones.ts`, `web/src/repo/milestones.ts`, `web/src/repo/extras.ts` (new),
`web/src/repo/progress.ts`, `web/src/db/client.ts`, `web/src/db/dispatch.ts`, `web/src/db/repos.ts`,
`web/src/ui/rewards/extras/HeatmapScreen.tsx`, `RecordsScreen.tsx`, `YearReviewScreen.tsx` with CSS modules (new),
`web/src/ui/stats/MilestonesSection.tsx` + `.module.css` (new), tests · **Reads:** `web/src/repo/achievements.ts`,
`web/src/repo/stats.ts`, `web/src/domain/e1rm.ts`, `web/src/ui/stats/AchievementsTab.*`, `web/src/ui/stats/tiers.ts`,
`web/src/ui/common/TopBar.tsx`, `web/src/repo/quests.ts`

**Goal:** milestone achievements that earn XP, and three bonus screens with their queries.

**Milestones** (for everyone, derived like lift achievements; tiers bronze → purple; XP = round(months × 100)):

| id | Counts | Targets | Months |
|---|---|---|---|
| `workouts` | finished sessions with ≥ 1 working set | 50, 100, 250, 500, 1000 | 3, 6, 15, 30, 60 |
| `sets` | completed non-warmup sets in finished sessions | 1 000, 5 000, 10 000, 25 000, 50 000 | 4, 18, 36, 90, 180 |
| `tonnage` | Σ weight × reps of those sets, tonnes | 100, 1 000, 5 000, 10 000, 20 000 | 1, 8, 40, 78, 156 |

Unlock date and session = the finished session (by date, then start) at which the running count reaches the target.

```ts
// domain/milestones.ts
export type MilestoneId = 'workouts' | 'sets' | 'tonnage';
export interface Milestone { id: MilestoneId; rank: number /* 1–5 */; target: number; tier: Tier; xp: number; label: string /* "100 workouts", "1 000 t" */; unlockedOn: string | null; unlockedBy: number | null }
export interface MilestoneRow { id: MilestoneId; name: string; value: number; milestones: Milestone[] }
// repo/milestones.ts
export function getMilestones(): MilestoneRow[];
export function getNewMilestones(sessionId: number): Milestone[]; // locked without the session, unlocked with it
```

Wave 1 notes: `finishedSessions()` now lives in `repo/quests.ts` (import it from there; `repo/progress.ts` imports `repo/quests.ts`, so do not import progress from quests). `getSessionAward` currently walks workout, achievements, quests and sets `levelBefore`/`levelAfter`.

Add milestone XP to `getProgress()`, and `milestones: (Milestone & { level: number; leveledUp: boolean })[]` to
`SessionAward`, walked after achievements and before quests; `levelAfter` stays the level after everything.
`MilestonesSection` is a component rendering one row per milestone kind as five tiles in the Achievements tab
style (big mono number instead of art, tier edges, locked dashed), exported for T7 to place; do not edit
`AchievementsTab.tsx`.

**Bonus views** (`repo/extras.ts`, screens each with `TopBar` and a back button, no props):

```ts
export function getTrainingDays(fromDate: string): { localDate: string; workSets: number }[];
export interface RecordEntry { localDate: string; sessionId: number; exerciseName: string; kind: 'e1rm' | 'weight'; valueKg: number; previousKg: number | null }
export function getRecords(): RecordEntry[];          // newest first; every time an exercise beat its own best e1RM (Epley, ≤ 12 reps, non-warmup) or heaviest completed working set, weighted exercises only, the first session of an exercise is not a record
export interface YearReview { year: number; years: number[] /* years with data */; trainingDays: number; workouts: number; workSets: number; tonnageKg: number; longestStreakWeeks: number; topMuscle: string | null; bestLifts: { name: string; e1rmKg: number | null; previousYearKg: number | null }[] /* the five achievement lifts */; achievementsUnlocked: number }
export function getYearReview(year: number): YearReview;
```

- `HeatmapScreen`: the last 53 weeks, Monday rows, columns per week, cells shaded by working sets (0, 1–9, 10–19,
  20–29, 30+) in accent tints, month labels, the count of training days; a cell tap toasts the date and sets.
- `RecordsScreen`: records grouped by year, each row date, exercise, new value and the gain over the previous best.
- `YearReviewScreen`: year chips (newest first), tiles for the figures, a list for the five lifts with the change.

Bind `milestones: ['getMilestones']` and `extras: ['getTrainingDays', 'getRecords', 'getYearReview']` in
`client.ts`, registered in `dispatch.ts` and `repos.ts`.

**Acceptance**

- Domain and repo tests for milestone thresholds, XP, new-milestone detection, records (first session not a record,
  ties not a record) and the year review figures; all checks pass.

**Out of scope**

- Routing to the screens and lock checks (T7); celebration cards (T8).

### T7 — Rewards screens: level road, wardrobe, share card

**Writes:** `web/src/ui/rewards/RewardsRoot.tsx`, `LevelRoad.tsx`, `Wardrobe.tsx`, `ShareCard.tsx`, `LockedView.tsx`
and their CSS modules (new), `web/src/ui/common/AppShell.tsx`, `web/src/ui/stats/AchievementsTab.tsx` (+ its CSS
module) · **Reads:** `web/src/domain/rewards.ts`, `web/src/ui/rewards/SquirrelAvatar.tsx`,
`web/src/ui/rewards/extras/*`, `web/src/ui/stats/MilestonesSection.tsx`, `web/src/ui/program/ProgramRoot.tsx`
(routing pattern), `web/src/router.ts`, `web/src/repo/stats.ts` (`getBigThree`), `web/src/repo/achievements.ts`

**Goal:** the screens that show and equip rewards.

**Context**

- Route `#/rewards` (add `rewards: RewardsRoot` to the roots map in `AppShell.tsx`; it is not a bottom tab, so it
  shows a back button). Segments: `''` level road, `wardrobe`, `heatmap`, `records`, `year`, `share`. View routes
  check `isUnlocked(level, 'view', id)` and otherwise render `LockedView` ("Unlocks at level N" with the reward
  name and XP to go).
- **Level road:** current level, title and XP bar at the top with a Wardrobe button; then every catalog level as a
  stop on a vertical line (reached: lit, items with Equip for title/outfit/finish/theme, Open for views, "Programs"
  for programs, nothing for quests; the next level: highlighted with XP to go; later: dimmed with XP to go). Scroll
  the next level into view on open.
- **Wardrobe:** sections Squirrel (outfit tiles with `SquirrelAvatar`, multi-select with `EXCLUSIVE_OUTFITS`, a
  preview avatar at the top wearing the selection), Finish (none + five swatches), Theme (four), Title (chips).
  Locked items dimmed with "Lv N". Saves through `api.settings.updateSettings({ ... })` (check the existing
  settings API name in `client.ts`).
- **Share card:** an SVG 1080 × 1350 drawn at screen width: avatar with outfits, level and title, the big-three and
  overhead press e1RMs (`api.stats.getBigThree` plus the achievement lift bests), achievements unlocked out of total,
  streak weeks, "STRACKER" footer in the logo green on black. Buttons: Share (`navigator.share` with a PNG file when
  `navigator.canShare({ files })`) and Save image (download). Render PNG by serialising the SVG, drawing it on a
  canvas at 1080 × 1350, `toBlob`.
- **Achievements tab:** a row at the top, "Level N · Title" with the next reward, opening `#/rewards`; and place
  `<MilestonesSection />` after the lift rows under a "Lifetime" heading.

**Acceptance**

- All checks pass; navigation between road, wardrobe and views works with back; equipping updates the setting.

**Out of scope**

- The Workout tab (T8); art (T4); theme application (T5, already in AppShell — keep its code when you add the route).

### T8 — Workout header, quests card, unlock cards

**Writes:** `web/src/ui/workout/WeekProgress.tsx`, `WeekProgress.module.css`, `WorkoutHome.tsx`,
`WorkoutHome.module.css`, `QuestsCard.tsx` + `.module.css` (new), `ActiveWorkout.tsx`, `web/src/ui/stats/celebration.ts`,
`web/src/ui/stats/CelebrationHost.tsx`, `CelebrationHost.module.css` · **Reads:** `web/src/domain/rewards.ts`,
`web/src/repo/progress.ts` (`SessionAward`), `web/src/repo/quests.ts`, `web/src/domain/milestones.ts`,
`web/src/ui/rewards/SquirrelAvatar.tsx`

**Goal:** show the rewards where the user trains.

**Context**

- **WeekProgress:** the level row gets the `SquirrelAvatar` (equipped outfits, ~48 px) on the left, the title as a
  small outlined chip after "Level N", and under the bar "Next at L: <reward names> · X XP to go" (or "All rewards
  unlocked"). Banked freezes as snowflake icons (lucide `Snowflake`, add to `Icon.tsx` if missing — `Icon.tsx` is
  yours to edit) beside the flame. Tapping the level area navigates to `#/rewards`. Keep the finish variable
  (`var(--accent-fill)`) T5 put on the segments.
- **QuestsCard** on `WorkoutHome` under the header when `getWeekQuests().unlocked`: three rows with text, progress
  (`value / target`, mono) and XP, done rows in accent with a check. Hidden when locked.
- **Unlock cards:** turn the celebration queue into a union: `{ kind: 'achievement', ... }` (as now),
  `{ kind: 'milestone', milestone, level, leveledUp }` (tile-style big number instead of art, "Lifetime milestone"
  kicker), `{ kind: 'level', level, rewards: Reward[] }` ("Level up" kicker, the big level number, the rewards that
  opened with Equip/Open buttons that navigate to `#/rewards/wardrobe` or the view, then "Next at L: …").
- **ActiveWorkout finish:** the XP toast stays; append completed quests to it ("+132 XP · ×1.2 · Quest +150");
  then queue achievement cards, milestone cards, and a level card with `rewardsBetween(levelBefore, levelAfter)` when
  `levelAfter > levelBefore` and that list is not empty.

**Acceptance**

- All checks pass; existing achievement card behaviour unchanged.

**Out of scope**

- Rewards screens (T7).

### T9 — Docs

**Writes:** `ARCHITECTURE.md`, `README.md`, `.claude/plans/level-unlocks.md` (Status line only) · **Reads:** this
plan, the code under `web/src/domain/{rewards,quests,milestones,progress}.ts`

**Goal:** describe rewards, freezes, quests, milestones, themes and the new screens.

**Steps**

1. `ARCHITECTURE.md`: a Scope bullet; a "### Rewards" section after "### Achievements" (catalog summary, derived and
   equipped settings, freezes rule, quest gate and pool, milestones table); new rows in Screens (Rewards – level
   road, wardrobe, share card, training calendar, record timeline, year in review); backup settings keys.
2. `README.md`: a feature bullet under Track progress.
3. Plan Status line: `implemented`.

**Acceptance**

- Text matches the code (numbers checked against the domain files); no attribution other than T. Syyrilä.
