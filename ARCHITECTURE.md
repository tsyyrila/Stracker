# Stracker – architecture

Stracker is a personal web app for logging strength training: program design, workout logging, history, estimated
1RM trends and weekly load per muscle group. Single user, single device, fully offline, installable as a PWA.

## Scope

- A 1RM per exercise, set by the user
- Workouts (the plans, stored as templates): reusable lists of exercises whose sets each have reps and a percentage
  of 1RM; weights are filled in when a workout is started, and the started workout is fully editable
- Programs, in two kinds: a training cycle (stored as a rotation), an ordered list of workouts stepped through one at a
  time, and a block, a fixed layout of weeks and days with its own maxes that is complete after its last day
- Default programs and default workouts (shown as program and workout templates): bundled files that can be added as ordinary, editable programs and workouts
- Workout logging, from the next workout of the active program, any other workout, or freestyle
- Workout history, editable
- Estimated 1RM graph per exercise, and the squat, bench press and deadlift estimates as a pie with their total
- Weekly load per muscle group, and weekly figures per exercise
- Bodyweight log with a graph and selectable time range and axis scale
- Weekly streak (weeks with training on 4 or more days) and a level from 1 to 100 from XP per workout times the
  streak multiplier, shown on the Workout tab; both are worked out from the finished sessions, never stored, so
  editing history, CSV import and backup restore keep them right
- Achievements for squat, bench press, deadlift, overhead press and incline bench press (five weights each, 25 in all),
  worth XP toward the level, shown as pixel-art tiles on the Stats tab and announced when finishing a workout unlocks
  one
- Level rewards every few levels from 1 to 100: titles, squirrel outfits, metal finishes, themes, bonus views, advanced
  default programs and, from level 12, three weekly quests. Streak freezes and lifetime milestones apply to everyone
- Sick days, marked on the Workout tab, which stand in for training days toward the weekly streak goal, and the XP the
  last workout earned, from the total before it to the total after, on the Workout tab
- User-editable exercise library and muscle library, with muscle targeting per exercise
- Settings: highlight color (the app is always kg and Monday-first)
- Backup export and import, and workout import from CSV

Left out for now: a rest timer, assisted exercises (bodyweight exercises log only the added weight and do not read
the bodyweight log), supersets, plate calculator, any language other than English, any server or account.

## Technology

| Concern | Choice |
|---|---|
| Language | TypeScript |
| UI | React 19, CSS Modules, lucide-react icons |
| Navigation | Hash router (`src/router.ts`) |
| State | `useLiveQuery` for stored data, `createStore` for small UI state |
| Database | SQLite (`@sqlite.org/sqlite-wasm`) in a Web Worker, stored on OPFS |
| Charts | uPlot |
| Build | Vite, `vite-plugin-pwa` (service worker, web manifest) |
| Tests | Vitest, Testing Library |
| Hosting | GitHub Pages, https://tsyyrila.github.io/Stracker/ |

## Layers

```
UI            React screens (src/ui), one folder per feature
Client        db/client.ts: typed `api`, one function per repository function, calls posted to the worker
Worker        db/worker.ts: opens the database, runs migrations and seeding, dispatches calls
Repositories  repo/*: SQL and the rules of the data model
Storage       SQLite on OPFS (SAH pool VFS), file /stracker.db
Domain        domain/*: pure functions, no database or DOM
```

- The UI never touches SQL. It calls `api.<module>.<function>(...)` from `db/client.ts`. The client builds `api`
  from the type of the repository modules (`db/repos.ts`), so a misspelt or missing name is a compile error.
- Each call is one message to the worker (`db/rpc.ts`), which runs the repository function inside `dispatch` and
  replies with the result and the names of the tables the call wrote. Writes inside a repository function run in
  one transaction.
- `useLiveQuery(tables, load, deps)` loads on mount and again whenever a call writes one of the listed tables, so
  every screen updates when the data changes. The client fans the written table names out through `tableEvents`.
- `createStore` (`ui/hooks/useStore.ts`) holds UI state shared between components, such as the toast and the
  expanded years in History. Settings are read through `useSettings`.
- The hash router keeps routes in `location.hash`: `#/workout`, `#/programs`, `#/history`, `#/stats`, plus `#/library`
  and `#/settings`. `AppShell` picks the feature root from the first segment and shows the bottom navigation on the
  four main tabs.
- The database opens once per origin. If Stracker is open in a second tab, or the browser has no OPFS, the worker
  reports an error and the app shows it.
## Data model

The schema is seven migrations in `db/schema.ts`: migration 1 is the original schema, frozen, migration 2 adds
block programs, set prescriptions and program-owned templates, migration 3 resets the stored unit and week start to
KG and Monday, migration 4 fixes the training max at 100%, migration 5 adds the program of a session, migration 6
adds the `sick_day` table and migration 7 copies the workout and program names into the session.
`PRAGMA user_version` holds the migration number.
Migrations are append-only and never drop user data; a database from a newer app is refused.

```mermaid
erDiagram
  MUSCLE_GROUP ||--o{ EXERCISE_MUSCLE : "targeted by"
  EXERCISE ||--o{ EXERCISE_MUSCLE : targets
  WORKOUT_TEMPLATE ||--o{ TEMPLATE_EXERCISE : plans
  TEMPLATE_EXERCISE ||--o{ TEMPLATE_SET : has
  EXERCISE ||--o{ TEMPLATE_EXERCISE : "planned in"
  PROGRAM ||--o{ PROGRAM_SLOT : has
  PROGRAM ||--o{ PROGRAM_WEEK : names
  PROGRAM ||--o{ PROGRAM_MAX : holds
  EXERCISE ||--o{ PROGRAM_MAX : "max of"
  PROGRAM |o--o{ WORKOUT_TEMPLATE : owns
  WORKOUT_TEMPLATE ||--o{ PROGRAM_SLOT : "placed in"
  WORKOUT_TEMPLATE |o--o{ WORKOUT_SESSION : "started from"
  PROGRAM |o--o{ WORKOUT_SESSION : "part of"
  WORKOUT_SESSION ||--o{ SESSION_EXERCISE : contains
  EXERCISE ||--o{ SESSION_EXERCISE : "performed as"
  SESSION_EXERCISE ||--o{ SET_ENTRY : has
  MUSCLE_GROUP {
    long id PK
    string name UK
    bool archived
  }
  EXERCISE {
    long id PK
    string name UK
    string notes
    real one_rm_kg "nullable"
    bool archived
    string type "COMPOUND, ISOLATION or BODYWEIGHT"
  }
  EXERCISE_MUSCLE {
    long exercise_id PK,FK
    long muscle_group_id PK,FK
    string role "PRIMARY or SECONDARY"
  }
  PROGRAM {
    long id PK
    string name
    bool active
    int next_position
    bool archived
    string kind "ROTATION or BLOCK"
    real training_max_percent
    string notes
  }
  PROGRAM_SLOT {
    long id PK
    long program_id FK
    int position
    long template_id FK
    int week "nullable, blocks"
    string label "nullable"
  }
  PROGRAM_WEEK {
    long program_id PK,FK
    int week PK
    string name
  }
  PROGRAM_MAX {
    long program_id PK,FK
    long exercise_id PK,FK
    real max_kg "nullable"
  }
  WORKOUT_TEMPLATE {
    long id PK
    long program_id FK "nullable, set for a block's day"
    string name UK "unique per program"
    bool archived
  }
  TEMPLATE_EXERCISE {
    long id PK
    long template_id FK
    long exercise_id FK
    int position
    int rest_seconds "nullable, unused"
    string notes
  }
  TEMPLATE_SET {
    long id PK
    long template_exercise_id FK
    int position
    int reps
    int reps_max "nullable, rep range"
    real percent_of_1rm "nullable"
    bool is_warmup
    bool amrap
    real rpe_target "nullable"
    bool optional
    int step_offset "plate steps"
  }
  WORKOUT_SESSION {
    long id PK
    long template_id FK "nullable"
    long program_id FK "nullable"
    instant started_at
    instant finished_at "null = in progress"
    date local_date
    string notes
    string title "nullable, workout name at start"
    string program_name "nullable, program name at start"
  }
  SESSION_EXERCISE {
    long id PK
    long session_id FK
    long exercise_id FK
    int position
    int rest_seconds "nullable, unused"
    string notes
  }
  SET_ENTRY {
    long id PK
    long session_exercise_id FK
    int position
    real weight_kg "nullable"
    int reps
    int reps_min "nullable"
    int reps_max "nullable"
    real rpe "nullable"
    bool is_warmup
    bool is_completed
    bool amrap
    real rpe_target "nullable"
    bool optional
  }
  BODYWEIGHT_ENTRY {
    long id PK
    date local_date UK
    instant measured_at
    real weight_kg
    string note "nullable"
  }
```

Settings are key/value rows in a `setting` table, outside the diagram. Sick days are one `sick_day` row per marked
date (`local_date`, the primary key), also outside it and with no foreign keys.

### Rules

- **Names in the UI and in the code differ.** The screens say Training cycle and Workouts; the schema, the repositories
  and the rules below say rotation and template (`ROTATION`, `workout_template`). A "workout" in the UI is a template
  row; a started one is a session.
- **References are by ID, never by name.** Renaming an exercise or muscle costs nothing and history follows.
- **A session is a copy, not a link.** Its exercises and sets live in `SESSION_EXERCISE` and `SET_ENTRY`, including
  the set's prescription, and point at `EXERCISE`, never at the template or program tables. Editing or deleting a
  template or program never changes history or graphs, and editing a session never changes its template.
- **Templates hold no weights.** A template exercise has a list of sets, and each set has its own reps and
  an optional percentage of the exercise's 1RM, so ramping schemes such as 65, 75, 85% are possible. The 1RM
  is a user-set value on `EXERCISE`, separate from the estimated 1RM in Stats.
- **A set can carry a prescription.** Beyond reps and percentage: a rep range (`reps` to `reps_max`), a max-reps
  flag, a target RPE, an optional flag and a plate-step offset. Starting a workout copies them to the set. A
  template exercise and a session exercise can also carry notes, and so can an exercise in the library.
- **Templates do not mark warmups.** `TEMPLATE_SET.is_warmup` stays in the schema but is always false; a set
  is marked as warmup in the started workout.
- **Shared templates are shared, not copied.** A program slot refers to a template, so one shared template can sit
  in several slots and in several programs, and editing it changes it everywhere. A variant is made with Duplicate.
- **A rotation is an ordered list of slots**, each holding a template, with no tie to weekdays and no rest slots.
- **A block is weeks and days.** Its slots carry a week number and an optional day label, `PROGRAM_WEEK` names the
  weeks, and the block owns its day templates (`workout_template.program_id`), which stay out of the shared template
  list. Template names are unique among shared templates and within one program.
- **A block has its own maxes.** `PROGRAM_MAX` holds one max per exercise, taken from the exercises' 1RMs when the
  block starts and editable at any time. `training_max_percent` scales them. A block's weights use these maxes,
  never the exercise's 1RM.
- **A training cycle can have maxes too.** When a rotation has percentage sets, the same panel and table apply: the
  active cycle's workouts use the program max where one is set and the exercise's 1RM where the lift has no max row.
  StrongLifts 5×5 ships with every set at 75% of the max.
- **One program is active at a time.** `PROGRAM.next_position` marks the next slot. The Workout screen offers that
  slot's template. Finishing a workout started from that slot advances the marker; Skip advances it without a
  workout; starting a different template or a freestyle workout leaves it where it is. A rotation wraps to the
  first slot after the last. A block stops one past the last slot, which is its completed state: the app then
  offers to update the 1RMs from the block's results or to restart the block, with new maxes from the current 1RMs or
  with the old ones.
- **Reordering or removing slots keeps the marker on the same slot** where possible, otherwise it moves to the slot
  now at that position.
- **Archive instead of delete.** An exercise, muscle, template or program that history refers to is hidden
  from pickers but kept. Hard delete is only allowed when nothing references the row.
- **`WORKOUT_SESSION.template_id` is nullable**: empty for freestyle sessions, set to null if the template is
  deleted.
- **A session remembers its program.** `WORKOUT_SESSION.program_id` is the active program the workout was started
  from, or the block that owns the workout; empty for any other workout and set to null if the program is deleted.
  Sessions from before migration 5 got the program that owns their workout, or the only program the workout sits in.
- **A session keeps its names.** Starting a workout copies the workout's name to `title` and the program's name to
  `program_name`. History, the week strip and the session detail show these, never the live names, so renaming or
  deleting a workout or program (a block's own days go with it) leaves past sessions as they were. `title` is empty
  for freestyle. Migration 7 filled both from the links that still existed; a session whose workout was already
  deleted stays Freestyle. The links stay for what needs the live rows, such as the last session of a workout.
- **A session with no `finished_at` is in progress**, and at most one exists. Every change is written as it is made,
  so closing the app mid-workout loses nothing.
- **Only completed sets count.** Planned sets exist as rows with `is_completed` false until they are ticked
  off. Finishing a workout deletes the sets that were never completed, and the exercises left empty by that;
  history and all statistics read completed sets only.
- **`BODYWEIGHT_ENTRY` stands alone** with no foreign keys, one entry per calendar day; logging again on the
  same day replaces that day's value. It is the table bodyweight exercises will read from when they are
  added.
- **Starter content.** The first start seeds 15 muscles and 37 common exercises from `seed/library.json`, all
  editable and deletable. The file refers to muscles by name; IDs are assigned on insert.
- **Every exercise is compound, isolation or bodyweight.** A new exercise, a seeded one, one created by a CSV import and
  one restored from a backup older than format 3 get the type from its name (`guessExerciseType`: names
  containing curl, raise, extension, fly and similar are isolation, pull-up, chin-up, push-up and dip are bodyweight, unless the name says weighted). The type is changed in the exercise detail
  screen and splits the 1RM list and the library list.
- **A bodyweight exercise logs the added weight.** Its weight field is empty for plain bodyweight, shown as BW and
  counted as 0 kg, or holds the kilograms added (`BW +10 kg`). Volume and the estimated 1RM use the added weight only.
- **Only compound exercises use 1RM percentages.** An isolation or bodyweight exercise in a template is a number of sets and one
  reps value: its template sets have no percentage, enforced in the template repository (older rows are cleaned
  when the template is opened). Its weights are logged in the workout like any other.
- **Rest times are stored, not used.** `rest_seconds` on template and session exercises and the two rest settings
  exist only so backups from the old Android app round-trip; there is no rest timer.

## Starting a workout from a template

Starting a workout instantiates the template: it copies the template's exercises into the new session and
creates every planned set, uncompleted, with its weight filled in. If a workout is already in progress, that one
is opened instead.

- **Weight** = the exercise's 1RM × that set's percentage, rounded to the nearest step of the unit
  (2.5 kg). Each set is calculated on its own.
- **Blocks.** For the next day of the active block the base is the block's max for the exercise times the
  training-max percentage, instead of the 1RM. The plate-step offset of the set then adds whole steps of the
  unit. A percentage set whose max is empty starts without a weight.
- **Fallback.** If the exercise has no 1RM or the template set has no percentage, the weight is taken from
  the same set number in the last completed session of that exercise, or its last set if that session had
  fewer; if there is none, it is left empty.
- **Isolation and bodyweight exercises** never get a weight from a percentage, only from the fallback.
- **Reps** come from the template set; for a rep range or a max-reps set the planned minimum is kept as `reps_min`.
- **Previous performance.** Under each set the active workout shows `Last: weight × reps` (and RPE when
  recorded) from the same set number of the last completed session of that exercise.
- **The instance is fully editable.** Weights, reps and RPE can be changed, sets added, removed or marked as
  warmup, and exercises added, removed, replaced or reordered. None of this touches the template.
- A later change to a 1RM or a template affects workouts started after it, not sessions already started or
  finished.

## Derived statistics

Both are computed on read and never stored, so correcting an old set or a muscle mapping corrects every graph.

### Estimated 1RM

- Epley: `e1RM = weight × (1 + reps / 30)`; a single rep counts as the weight itself.
- One point per exercise per session: the highest e1RM among that session's sets.
- Warmup sets and sets above 12 reps are excluded.
- The estimate never overwrites the user-set 1RM. The 1RM list shows the estimate beside each value and
  offers to adopt it.
- The formula sits behind an interface (`E1rmFormula`) so another one can be added as a setting.

### Big three

The e1RM tab shows this until an exercise is picked (`getBigThree` in `repo/stats.ts`, `ui/stats/BigThree.tsx`). It
looks up Squat, Bench press and Deadlift by name, case-insensitively and archived ones included, and takes each lift's
best estimated 1RM over all its sessions, or the stored 1RM when it has no estimate yet. A lift with neither is left
out of the pie but still listed. A pie shows each lift's share of the total, the list under it gives each lift's
value and percentage and the total, and a row opens that exercise's graph. With no value for any of the three the tab
shows a hint instead.

### Achievements

`domain/achievements.ts`, `repo/achievements.ts`, `ui/stats/AchievementsTab.tsx`. Twenty-five achievements: five
lifts matched by exercise name, case ignored, so variations such as Front squat or Incline dumbbell press do not count,
each with five weights in the tiers bronze, silver, gold, titanium and purple:

| Lift | kg |
|---|---|
| Squat, Bench press, Deadlift | 60, 100, 140, 180, 220 (the 20 kg bar with 1 to 5 plates of 20 kg a side) |
| Overhead press | 40, 60, 80, 100, 120 |
| Incline bench press | 60, 100, 120, 140, 180 |

- **Unlocked** by the first finished session with a completed set of at least one rep at or above the weight. Warmups
  count: the weight was lifted. The unlock date is that session's date.
- **XP**: `100 × months`, where months is the training an average lifter needs to reach the weight, an explicit table
  per lift in `LIFTS`. Deadlift 75 to 7 200, squat 125 to 12 000, bench press 250 to 24 000, overhead press 200 to
  22 000, incline bench press 600 to 25 000; 209 450 for all 25. It is added to the workout XP without the streak
  multiplier, so it raises the level.
- **Art**: the plates are the real ones for the weight on a 20 kg bar, per side (kg − 20) / 2 taken greedily as 20, 10,
  5 and 2.5 kg plates (`platesPerSide`), the lighter ones drawn shorter. The card subtitle says "two plates" when a
  side is whole 20 kg plates and "10 kg a side" otherwise.
- **Derived, never stored**, like streaks and levels: editing history, CSV import and backup restore recalculate them
  without any announcement.
- **Announced only on Finish.** `getSessionAward` returns the achievements that were locked without the finished
  session and are unlocked with it (a backdated session that only moves an unlock date earlier announces nothing),
  each with the level its XP reaches. Each gets a card over a scrim, closed with a tap, after the workout's XP toast.

### Rewards

`domain/rewards.ts`, `domain/quests.ts`, `domain/milestones.ts`, `repo/quests.ts`, `repo/milestones.ts`,
`repo/extras.ts`, `ui/rewards/`. The reward catalog is fixed; each reward opens at its level and stays open.

| Level | Unlocks |
|---|---|
| 1 | Rookie title |
| 3 | Headband |
| 5 | Regular title |
| 8 | Bronze finish, wrist wraps |
| 10 | Training calendar, Lifter title |
| 12 | Weekly quests, lifting belt |
| 15 | Silver finish, record timeline |
| 18 | Knee sleeves |
| 20 | Share card, 5/3/1 Boring But Big, Iron title |
| 25 | Gold finish, singlet, year in review |
| 30 | Terminal theme, Texas Method, Steel title |
| 35 | Chalk |
| 40 | Titanium finish |
| 45 | AMOLED black theme |
| 50 | Smolov Jr., Titan title |
| 60 | Gold belt |
| 75 | Purple finish, Legend title |
| 90 | Cape |
| 100 | Crown, Gold on black theme, Flying Squirrel title |

- **Equipped look.** The title, outfits, metal finish and theme are chosen in settings and stored as `title`, `outfits`,
  `finish` and `theme`. `resolveEquipped` drops any choice the level does not reach and falls back to rookie, no
  outfit, no finish and the default theme. Of the two belts only one is worn, the last one chosen. The finish colours
  the level bar, goal segments and buttons; the theme sets the colour variables.
- **Streak freezes.** Each 8 finished weeks with training on 4 or more days bank a freeze, at most 2. A finished week
  without that spends a freeze instead of breaking the streak; with none banked the streak resets, and the 8-week count
  starts again. The running week never spends one. Progress reports the freezes banked.
- **Sick days.** A date marked as a sick day (`repo/sickDays.ts`, past or future, never a day with a finished
  workout) counts as one training day toward the week's 4; a sick day on a date that later gets a workout counts once.
  A finished week that reaches 4 only with sick days, even 4 of them, keeps the streak as it was: it does not add a
  week, does not spend a freeze and does not count toward the next one. A week with 4 training days counts as usual
  whatever sick days it has. The running week adds to the streak only on training days. Progress reports this week's
  sick days, the Workout tab stripes them in the week strip and the goal segments, and a tap on any day without a
  workout marks or clears it ("Another day…" opens a calendar for other weeks, up to a year ahead). Sick days change
  no XP directly, only the streak multiplier of later weeks.
- **Last workout XP.** Under the level, the Workout tab shows the most recently finished workout: the XP it earned in
  all (workout, achievements, milestones and quests, as on Finish), the total XP before and after it, any level change,
  and the week's multiplier (`getLastWorkoutXp` in `repo/progress.ts`). "Before" is the current total less what the
  workout earned. A tap opens the workout in History.
- **Weekly quests** open at level 12, counting only the workout XP earned before the week, and only for weeks starting
  on or after 2026-12-14. Each week has three quests, picked from the pool below by a hash of the week's start date.
  Their targets come from earlier sets only, so they do not change while the week runs. Progress uses
  the week's finished sessions and bodyweight entries.

| Quest | Done when | XP |
|---|---|---|
| 8 sets for a muscle trained as primary in the previous 4 weeks | 8 or more working sets of its exercises | 150 |
| Train on a Tuesday to Saturday, by hash | A training day on that weekday | 150 |
| A lift set at 85% of its best estimated 1RM (Epley, 1 to 12 reps) before the week; the lift is picked from squat, bench press, deadlift and overhead press, and skipped if it has no earlier set | A working set at 85% or more of that | 250 |
| Train on 5 days | 5 training days | 300 |
| Working sets, at least 20 or 1.1 times the previous 4 weeks' average | Working sets at or above the target | 200 |
| Tonnage of 1.1 times the previous 4 weeks' average, rounded to 0.5 t, skipped if that is 0 | Working tonnage at or above the target | 250 |
| Log your bodyweight 3 times | 3 bodyweight entries dated in the week | 150 |
| 10 sets for Calves, from the week of 2026-12-21 | 10 or more working sets of exercises with calves as primary | 150 |
| 8 sets for Forearms, from the week of 2026-12-21 | 8 or more working sets of exercises with forearms as primary | 150 |
| 12 sets for Abs, from the week of 2026-12-21 | 12 or more working sets of exercises with abs as primary | 200 |

The fixed-muscle quests are skipped when no exercise has that muscle as primary, and a week never asks for the same
muscle twice. A quest added later joins the pool from a set week on, so the weeks before it keep their draw and XP.

Quest XP is recomputed from history, so editing a muscle mapping can change past quests; stored 1RMs do not affect it.

- **Milestones** are lifetime totals for everyone, not level rewards: workouts (sessions with a working set), working
  sets and tonnage (weight × reps of working sets). Each track has five tiers, and each tier is worth 100 XP per month
  an average lifter needs to reach it:

| Track | Tiers | XP |
|---|---|---|
| Workouts | 50, 100, 250, 500, 1 000 | 300, 600, 1 500, 3 000, 6 000 |
| Sets | 1 000, 5 000, 10 000, 25 000, 50 000 | 400, 1 800, 3 600, 9 000, 18 000 |
| Tonnage | 100, 1 000, 5 000, 10 000, 20 000 t | 100, 800, 4 000, 7 800, 15 600 |

  A tier unlocks at the finished session where the running total reaches it, and is announced on Finish like an
  achievement. Milestones are derived, never stored, like achievements.

### Weekly load per muscle group

- Each completed non-warmup set counts towards every muscle its exercise targets: 1.0 for a primary muscle, 0.5 for a
  secondary one. The two weights are constants in `domain/weeklyLoad.ts`.
- Primary metric: weighted set count per muscle per week. Secondary metric: volume
  (`weight × reps × weight factor`).
- Weeks are grouped by `local_date` and start on the week start setting (always Monday in the UI).
- Muscle mapping changes are retroactive: past weeks are recalculated with the current mapping.
- The screen opens on four groups, defined by muscle name in `domain/muscleRegions.ts` (`LOAD_GROUPS`): Chest (chest,
  front delts, side delts), Back (lats, upper back, lower back, rear delts), Legs (quads, hamstrings, glutes, calves)
  and Arms (biceps, triceps, forearms). Abs and muscles the user adds belong to no group and show only under All
  muscles.
- A set counts once per group, at the highest factor among the group's muscles its exercise targets
  (`perGroup` in `domain/weeklyLoad.ts`): a bench press set is 1 chest set, not 1.5 for chest and front delts. A
  group's figure is therefore at most the sum of its muscles' figures.

### Weekly figures per exercise

- For one picked exercise, per week: completed non-warmup sets, volume (`weight × reps`) and the heaviest set.
- Weeks start on Monday as well. The chart covers the selected range (3 months by default); a week without
  sets counts as zero sets and volume and has no top weight.

### Bodyweight trend

- The graph shows each logged weight as a point and a 7-day moving average as the line, so daily
  fluctuation does not hide the trend.
- Time range options are the same on every chart, shown below it: 1 month, 3 months, 6 months, 1 year, all.
  The muscle trend chart counts its range back from the selected week.
- Vertical axis options: fit to the data in view, or start from zero.
- The change figure compares the moving average at the start and end of the selected range.

## Units

- Weights, including bodyweight, are stored in kg as decimals. The app shows and accepts kg only; the `unit`
  setting stays in code and the database but has no control, and migration 3 and backup import force KG.
- Increment buttons step 2.5 kg.
- Volume and tonnage are always shown in tonnes, whatever the weight unit: two decimals under a tonne (`0.45 t`),
  one from there (`9.8 t`), and `<0.01 t` for a sliver under 5 kg (`formatVolume` in `domain/units.ts`).

## Time

- Sessions store the start and finish instants plus the local calendar date at the time of logging, so
  late-night sessions and weekly grouping do not shift with time zone or daylight saving changes.
- Dates are `YYYY-MM-DD` text and date arithmetic is done on them directly (`domain/dates.ts`), not through the
  browser's time zone.

## Theme

- The app is dark only, with a flat look: no filled cards, hairline separators, a thin vertical rule starting each
  block, small corners (6 px) and at most one filled button per screen.
- Colors, radius and insets are CSS variables in `ui/common/theme.css`. Screens use `var(--accent)` and the other
  variables and never hardcode the accent.
- The highlight color is a user setting stored as `#RRGGBB`, default green. `applyTheme` sets `--accent`, a darker
  `--accent-container` and the text colors on them (`--on-accent`, `--on-accent-container`), which switch between
  black and white from the luminance of the color, so any chosen color stays readable.
- Settings offers preset swatches, a hex field and separate R, G and B fields (0–255), kept in sync. Invalid input
  is rejected with an inline error and the previous color is kept.
- Weights, reps, set counts, volumes, durations, percentages and list dates are set in monospace so they line
  up. The shared pieces (`MonoText`, `RuleBlock`, `LogRow`, `LogLabel`, `LogChip`, `PrimaryButton`, `QuietButton`,
  `StatTile`, `MiniBar`) are in `ui/common`.

## Data safety

- **Storage.** The browser keeps the database in its origin-private file system. The app asks for persistent
  storage, but clearing the site's data still deletes it, so export a backup now and then; Settings warns when the
  last export is old.
- **Backup.** Manual export and import of a JSON file. The file carries a format number and includes settings,
  so older backups remain importable.

### Backup file format

One JSON file named `stracker-backup-YYYY-MM-DD.json`:

```json
{
  "format": "stracker-backup",
  "schemaVersion": 7,
  "exportedAt": "2026-12-12T10:15:00Z",
  "settings": {
    "unit": "KG",
    "highlightColor": "#1D9E75",
    "weekStart": "MONDAY",
    "e1rmFormula": "EPLEY",
    "defaultRestSeconds": 120,
    "restTimerEnabled": true,
    "title": "rookie",
    "outfits": [],
    "finish": null,
    "theme": "default"
  },
  "muscleGroups": [],
  "exercises": [],
  "exerciseMuscles": [],
  "templates": [],
  "templateExercises": [],
  "templateSets": [],
  "programs": [],
  "programSlots": [],
  "programMaxes": [],
  "programWeeks": [],
  "sessions": [],
  "sessionExercises": [],
  "sets": [],
  "bodyweightEntries": [],
  "sickDays": []
}
```

- Each array holds the rows of one table, with the same fields and IDs as the database, so references stay
  intact. Archived rows are included. The rest settings are kept only so the file stays compatible with the old
  Android app. The reward settings (`title`, `outfits`, `finish`, `theme`) are the equipped look; a file without them
  takes the defaults.
- Weights are always in kg, instants in UTC ISO 8601, dates as `YYYY-MM-DD`.
- `schemaVersion` is the format number, `CURRENT_BACKUP_SCHEMA` in `backup/format.ts`, and is separate from the
  database migration number. The app writes format 7 and reads formats 1 to 7. Format 2 added the rest fields,
  format 3 the exercise type (older files get it from the exercise name), format 4 block programs and set
  prescriptions, format 5 the bodyweight type and the program of a session (older files get it from the workout),
  format 6 the sick days, a list of dates (older files have none), and format 7 the session's `title` and
  `programName` (older files get them from the workout and program in the file); fields a file lacks take their
  defaults. A newer file is refused.
- Import replaces all data after a confirmation; it does not merge. The default programs and workouts are not part
  of the data, so an import neither removes nor duplicates them. The file is validated in full (shapes,
  unique names, references, at most one session in progress and one active program) before anything is written, and
  the replacement runs in one transaction.

### Workout import from CSV

Workout history can be imported from a CSV file in Settings. Unlike a backup import it merges into the
existing data.

- One row per set, columns found by header name: `date`, `exercise` (required), `workout`, `set`, `weight`,
  `unit`, `reps`, `rpe`, `warmup`, `note`.
- The separator (`;`, `,` or tab) is detected from the header. Decimal comma and decimal point are both
  accepted, and dates as `YYYY-MM-DD` or `D.M.YYYY`, so a file saved from Excel with Finnish settings works.
- Rows group into finished sessions by date and workout name; the workout name becomes the session's title. A row
  without reps is not a set; its text is kept in the session notes, as are the notes of the sets.
- Exercises match by name. Unknown names are shown in a preview where each is created as a new exercise or
  mapped to an existing one. Nothing is written before the preview is confirmed, and the import runs in one
  transaction.
- A session whose date and sets already exist is skipped, so importing a file twice adds nothing.

### Default programs and workouts

Both are JSON files bundled at build time (`import.meta.glob`) and never stored in the database until one is added,
so they do not appear in backups and an import cannot remove them. Adding one creates ordinary, fully editable rows.
Exercises are matched to the exercise library by name, case-insensitively; an archived match is restored and an
unknown name creates a new exercise. A name already taken gets a number, as in "Push (2)".

- `seed/programs/*.json`, listed by `repo/programLibrary.ts`: Candito 6 Week Strength, PPLUL, StrongLifts 5×5, 5/3/1
  Boring But Big, Texas Method and Smolov Jr. The last three open at levels 20, 30 and 50; until then they are listed
  with "Unlocks at level N" and cannot be added. The 5/3/1 percentages are stored as a share of the 1RM already
  multiplied by 0.9, because the app's training max is fixed at 100. Texas Method runs volume 5×5 at 77.5%, recovery
  squat at 62.5% and press at 70%, and intensity 5 at 87.5%. A file
  has a `name`, `kind` and optional `notes`. A `BLOCK` file has `weeks` (each with an optional name and its `days`),
  optional `maxes` (exercise names) and `trainingMaxPercent`. A `ROTATION` file has `days` at the top level, each with
  a `label` that names its workout. Either way each day lists `exercises`, whose sets can be written as `count`
  identical sets with `reps`, `repsMax`, `percent`, `rpe`, `amrap`, `optional` and `stepOffset`. The program owns the
  workouts it creates, so a second copy never collides on names.
- `seed/workouts/*.json`, listed by `repo/workoutLibrary.ts`: Full body A, Full body B, Lower body, Pull, Push and
  Upper body. A file has a `name` and `exercises` written the same way. Adding one creates a shared workout.

On the Programs screen the user's own list sits under "Your programs" or "Your workouts", and the bundled ones below it
under "Program templates" or "Workout templates", a collapsed "Show 6 templates" row captioned "Add one to get your own
editable copy", collapsed on every visit. Tapping an item opens a sheet with its summary and an
add button, and adding opens the new program or workout for editing.

## Screens

| Screen | Purpose |
|---|---|
| Workout | A strip of the current week with trained days filled, a tap opens that day's workout and a tap on a day without training marks or clears a sick day; the last workout's XP, from the total before to the total after; offers the next workout of the active program (for a block, "Week 3 · Day 2") with its exercises and sets in a rounded panel, and Skip, a line summarising the last session of that workout, Choose a workout, which lists the others, and freestyle; the started workout has every planned set filled in and is fully editable, with an elapsed-time clock in the top bar; a completed block offers Update 1RMs and Restart |
| History | Sessions grouped by year, years collapsed until tapped, each row with date, workout, its program when it was part of one, set count and volume; session detail, read-only with minutes, sets and volume tiles, and an edit mode for changing or deleting past sessions |
| Programs | Two tabs. Training cycle lists Your programs (training cycles and blocks) with the active one marked, a + that asks for the kind, and below them the collapsed Program templates, each added as an editable copy. Workouts lists Your workouts with a Show archived chip and the collapsed Workout templates |
| Programs – training cycle | Ordered list of workouts with the next one marked; add, remove, reorder; notes; planned sets per muscle for one full cycle; planned tonnage per lift and workout as a line chart, each lift a chip that hides or shows its line |
| Programs – block | Weeks and days; maxes and training-max percentage; copy a week, raise or lower one lift's percentages for a week; planned sets per muscle for any week; planned tonnage per lift and week as a line chart, each lift a chip that hides or shows its line; notes; Update 1RMs and Restart once complete |
| Programs – workouts | Workout editor with exercises and, per set, reps, rep range, percentage of 1RM with the resulting weight shown, max-reps, RPE target and optional flags, the sets folded to a one-line summary until tapped; isolation and bodyweight exercises take only sets and reps; reorder, duplicate |
| Stats – e1RM | Until an exercise is picked, a pie of the squat, bench press and deadlift estimates with their total; pick an exercise (from the compound or the isolation list, or a pie row) and a range for a line graph of best e1RM per session over time |
| Stats – weekly load | Bars for Chest, Back, Legs and Arms for a selected week, each opening its muscles, and All muscles for every muscle; a trend over weeks of all groups, the opened group or a tapped muscle; pressing the week title opens a calendar to jump to any past week; an Exercise mode graphs weekly sets or volume for one exercise and lists the recent weeks with their sets and volume |
| Stats – bodyweight | Log the weight for today or a picked day; graph with time range and axis scale options; list of entries, tap one to change its weight or day |
| Stats – achievements | Unlocked count (of 25) and XP; one row per lift (squat, bench press, deadlift, overhead press, incline bench press) with its best weight and five tiles showing the lift in pixel art with the plates for the weight, edged in the tier colour, locked ones dimmed with a dashed edge; a tile tap shows the unlock date or the kilograms to go; below them the lifetime milestones for workouts, sets and tonnage |
| Rewards – level road | The level and XP toward the next, the next reward marked, and every reward by level; a locked reward opens a note with the level it unlocks at |
| Rewards – wardrobe | Title, outfits, metal finish and theme chosen from what the level has unlocked, previewed on the squirrel |
| Rewards – share card | A picture of the level, the equipped look and the lifts, to share |
| Rewards – training calendar | A year of training days as a heatmap (level 10) |
| Rewards – record timeline | Every time a lift's best went up (level 15) |
| Rewards – year in review | The training year in numbers (level 25) |
| Library | Exercises, split into compound, isolation and bodyweight, and muscles: create, rename, archive, with archived rows hidden unless Show archived is on; set primary and secondary muscles, notes and the type per exercise |
| Settings | 1RM per exercise, highlight color, backup export and import, CSV import |
| Settings – 1RM per exercise | Compound / Isolation switch over a searchable exercise list with the 1RM for each, the current estimate beside it, and a button to adopt the estimate; Adopt all and Clear all act on the rows shown |

Bottom navigation: Workout, Programs, History, Stats. Library and Settings open from the top bar.

## Testing

- Vitest, run with `npm test` in `web/`; files are in `web/test/` and mirror `src/`.
- The default environment is node. Domain tests, the backup format and the repository tests run there, with the
  repositories against an in-memory SQLite database (`openMemoryDb`) migrated and seeded as in the app. Migration
  tests cover every step from an empty database and from earlier versions.
- UI tests (components and hooks such as `useLiveQuery`) opt into jsdom with `// @vitest-environment jsdom` at the
  top of the file and use Testing Library.

## Deployment

`.github/workflows/pages.yml` runs on every push to `main` that touches `web/`, `seed/` or the workflow: `npm ci`,
`npm test`, `npm run build`, then it publishes `web/dist` to GitHub Pages. The build uses relative paths
(`base: './'`) so the app works under the `/Stracker/` path, and it needs the full checkout because it imports
`seed/library.json`. The service worker precaches the app, and a new version reaches an installed app through an update prompt.
