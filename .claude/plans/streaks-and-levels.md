# Plan: Weekly streaks and levels

**Status:** implemented (Workout tab layout D: the week strip as the streak goal)

## Objective

Make training a little game. A week with training on at least 4 days keeps a weekly streak going. Each workout gives
XP, multiplied by the streak multiplier, and the total XP gives a level from 1 to 100. The Workout tab shows the
streak, the multiplier, this week's progress toward 4 days and the level with progress to the next one. Finishing a
workout shows the XP it earned.

Finished means: the rules below are covered by domain and repository tests, the Workout tab shows the header, the
finish toast shows the award, and `npm test`, `npm run lint` and `npm run build` pass.

## Rules

All numbers are constants in `domain/progress.ts` so they can be tuned later.

- **Training day.** A local date with at least one finished session that has at least one completed working set
  (`is_completed = 1 AND is_warmup = 0`, the existing `WORK_SETS`). Two sessions on the same day count as one day.
- **Week.** Monday to Sunday (`startOfWeek(date, 'MONDAY')`).
- **Qualified week.** A week with at least `STREAK_DAYS = 4` training days.
- **Streak.** The number of qualified weeks in a row, counted back from last week. The current week never breaks
  the streak while it is still running: if it already qualifies it adds 1, if not it adds nothing yet. A finished
  week with fewer than 4 days resets the streak to 0.
- **Multiplier.** `1 + 0.1 × min(streak, 10)`, from ×1.0 up to ×2.0 after 10 weeks. Every workout in a week uses the
  multiplier of the streak going *into* that week (the qualified weeks before it), so the multiplier is known
  before training and does not change halfway through a week.
- **Workout XP.** `50 + 5 × min(working sets, 20)`, so 50 to 150 before the multiplier. Rewarding sets rather
  than tonnage keeps light days, bodyweight work and isolation work fair. The cap keeps a marathon session from
  being worth a week.
- **Level.** From 1 to 100. Total XP needed for level L is `45 × (L − 1)²` → `level = 1 + floor(√(xp / 45))`,
  capped at 100, so 441 045 XP for level 100. Level 1 → 2 costs 45 XP, less than the smallest workout earns (55),
  and each level after costs 90 XP more than the one before.

| Level | Total XP | At 4 workouts a week of ~16 working sets, unbroken streak |
|---|---|---|
| 2 | 45 | the first workout |
| 10 | 3 645 | about 6 weeks |
| 25 | 25 920 | about 7 months |
| 50 | 108 045 | about 2 years |
| 75 | 246 420 | about 4.6 years |
| 100 | 441 045 | about 8.2 years (7 with 20-set workouts, 9.7 with 12) |

## Design: derived, not stored

Streak, XP and level are calculated from the finished sessions every time, nothing is stored.

- History is editable, sessions can be deleted, CSV import adds old sessions and backup restores replace
  everything. Derived values are always right after any of these; stored counters would need updating in each.
- No migration and no change to the backup format.
- Existing history counts straight away: someone who has logged a year starts at the level that year earns.
- Cost: one grouped query over the finished sessions, a few thousand rows at most, then a linear pass in JS.

## Code changes

### Domain: `src/domain/progress.ts` (new, pure)

```ts
export const STREAK_DAYS = 4;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 100;
export const LEVEL_XP = 45;

export interface SessionXpInput { id: number; localDate: string; workSets: number }

export interface Progress {
  totalXp: number;
  level: number;              // 1..100
  levelStartXp: number;       // XP at which the current level began
  nextLevelXp: number | null; // null at level 100
  streakWeeks: number;        // includes the current week if it already qualifies
  multiplier: number;         // the current week's multiplier
  weekDays: number;           // training days so far this week
}

export function sessionBaseXp(workSets: number): number;
export function multiplierFor(streak: number): number;
export function xpForLevel(level: number): number;
export function levelForXp(xp: number): number;
export function computeProgress(sessions: SessionXpInput[], today: string): Progress;
/** The XP one session earned, with the multiplier its week had. */
export function sessionAward(sessions: SessionXpInput[], sessionId: number): { xp: number; multiplier: number } | null;
```

`computeProgress` groups sessions into weeks, walks the weeks oldest first, keeps the running streak (resetting on a
finished unqualified week, including empty weeks in between), awards each session `base × multiplierFor(streak
into its week)`, then derives the level. XP is rounded per session so the toast and the total agree.

### Repository: `src/repo/progress.ts` (new)

- `getProgress(): Progress`: one query for every finished session with its completed working-set count, then
  `computeProgress(rows, todayLocal())`.
- `getSessionAward(sessionId): { xp; multiplier; level; leveledUp } | null`: same rows, the award for that
  session and whether it moved the level.
- Add `progress: typeof import('../repo/progress')` to `db/repos.ts`.

```sql
SELECT w.id, w.local_date,
       (SELECT COUNT(*) FROM set_entry s JOIN session_exercise x ON x.id = s.session_exercise_id
         WHERE x.session_id = w.id AND s.is_completed = 1 AND s.is_warmup = 0) AS work_sets
  FROM workout_session w
 WHERE w.finished_at IS NOT NULL
 ORDER BY w.local_date, w.started_at
```

### UI

- `ui/workout/ProgressHeader.tsx` + `.module.css` (new): shown at the top of `WorkoutHome`, above the week strip.
  - Left: a lucide `Flame` with the streak (`6 wk`) and the multiplier (`×1.6`). Muted when the streak is 0.
  - Right: `Lv 137` in mono accent with a thin bar from `levelStartXp` to `nextLevelXp`, and `1 240 / 1 900 XP`.
  - Under the week strip: `2 / 4 days this week`, turning to accent with a check once the week qualifies.
  - Loaded with `useLiveQuery(['workout_session', 'set_entry'], () => api.progress.getProgress(), [])`.
- `ActiveWorkout.tsx` finish: after `api.sessions.finish(sessionId)`, call `api.progress.getSessionAward(sessionId)`
  and show the toast `+132 XP · ×1.2` or, on a level change, `+132 XP · Level 141`.
- History session detail (optional, small): the session's XP next to its volume.

### Tests

- `test/domain/progress.test.ts`: XP formula and cap; two sessions on one day count as one day; streak across
  qualified weeks; reset after a 3-day week and after an empty week; the running week adds to the streak only once
  it has 4 days and never breaks it; multiplier comes from the streak into the week and caps at ×2.0; level curve
  boundaries (`levelForXp(xpForLevel(L)) === L`) and the cap at 100; a session with no working sets earns
  nothing and is not a training day.
- `test/repo/progress.test.ts`: unfinished sessions and warmup or uncompleted sets are ignored; deleting a session
  lowers the total; `getSessionAward` returns the award and the level change.

### Docs

- `ARCHITECTURE.md`: scope line for streaks and levels, `domain/progress.ts` and `repo/progress.ts`, and the note
  that they are derived.
- `README.md`: one feature line; new screenshot of the Workout tab when the screenshots are next retaken.

## Left out

- Streak freezes or a grace week (holidays, illness). Easy to add later as a rule in `computeProgress`.
- Achievements, badges, sounds or level-up animations beyond the toast.
- A setting to turn the feature off or change the 4-day target.
