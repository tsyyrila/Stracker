# Plan: Full programs (block programs and a built-in program library)

**Status:** planned, executed by the React port session after the port's review fixes land (see "Execution" at
the end) · **Profile:** lean. All UI work is `.tsx` on the port's patterns.

## Objective

Ship complete, spreadsheet-style programs such as Candito 6 Week Strength with the app, and let the user add one,
edit any set's reps and percentage, set the maxes once, and run it week by week.

Finished means: the user picks "Candito 6 Week" from a program library, enters (or confirms) squat/bench/deadlift
maxes, sees every week and day with weights computed from those maxes, edits any set, runs it from the Workout
screen with "Week 3 · Day 2" shown, and the program reports itself complete after the last day. Backups round-trip
all of it. `npm run check` and `npm test` pass in `web/`, and the flow has been walked in the `web-dev` preview at
375 px.

## What the app has now and what is missing

The app already has most of the spreadsheet cell: a template set holds reps and `percent_of_1rm`, the 1RM lives on
`exercise.one_rm_kg`, and starting a workout computes `roundToStep(1RM × % / 100)`. What a real program needs on top:

| Gap | Today | Needed |
|---|---|---|
| Structure | A program is a rotation of slots that wraps forever | Weeks × days, finite, ends after the last day |
| Template ownership | Templates are shared; Candito would add ~25 one-off templates to the template list | Templates owned by a program: hidden from the shared list, copied and deleted with the program |
| Set prescription | Fixed reps, optional % | Rep range (4–6), AMRAP ("max reps", reps = minimum), RPE target, optional set |
| Maxes | One global 1RM per exercise | Program inputs: the maxes the program is computed from, plus a training-max % (100 for Candito, 90 for 5/3/1-style programs) |
| Distribution | Only the exercise library is seeded | A program library of portable JSON files, added on demand |

## Design

### Program kinds

- `program.kind`: `'ROTATION'` (today's behaviour, default) or `'BLOCK'`.
- `program_slot` gains `week` (INTEGER, NULL for rotation) and `label` (TEXT, e.g. "Day 2"). Block slots are
  ordered week-major by `position`; `week` is for grouping and display.
- A block's marker advances like a rotation's but does not wrap: after the last slot the program is complete
  (`next_position = slot count`). The Workout screen then shows "Program complete" with Restart and "Update 1RMs"
  (see phase 6). Skip, reorder and remove keep the existing marker rules.

### Program-owned templates

- `workout_template.program_id` (nullable FK to `program`, ON DELETE CASCADE). NULL = shared template as today.
- Owned templates are excluded from the template list and pickers. **Names are scoped per program (decided
  2026-12-13):** every Candito copy can have its own "Week 1 Day 1". Migration 2 replaces
  `index_workout_template_name` with a unique index on `(IFNULL(program_id, 0), name)`, so shared templates
  stay unique among themselves and owned ones within their program. `templates.ts` name checks and backup
  `uniqueNames` validation follow the same scope.
- Duplicating a program deep-copies its owned templates; deleting a program deletes them. History is unaffected:
  `workout_session.template_id` is already ON DELETE SET NULL and sessions are copies.
- A block may still reference shared templates; ownership is per template, not per program kind.

### Set prescription

`template_set` gains:

| Column | Meaning |
|---|---|
| `reps_max` INTEGER NULL | Upper end of a rep range; `reps` is the lower end |
| `amrap` INTEGER NOT NULL DEFAULT 0 | Max reps; `reps` is the minimum target |
| `rpe_target` REAL NULL | Target RPE, shown in the workout, pre-fills nothing |
| `optional` INTEGER NOT NULL DEFAULT 0 | Shown dimmed in the workout; skipping it is normal |

These work for rotation templates too. In a started workout the set gets `reps` (the minimum) and the prescription
is shown beside it ("4–6", "MR", "@8", "optional"). That needs the prescription on the session side as well:
`set_entry` gains the same four columns, copied at start, so editing the template later never changes history.

### Maxes and weight resolution

- `program_max(program_id, exercise_id, max_kg)` and `program.training_max_percent` (REAL, default 100).
- **Snapshot at start, editable any time (decided 2026-12-13).** `program_max.max_kg` is nullable. When a block
  starts (added from the library, created, or restarted), one row per compound exercise in its templates is
  written with that exercise's current `one_rm_kg`. A compound exercise added to the program later gets its row
  from the 1RM at that moment. After that the program never reads `exercise.one_rm_kg` again: later 1RM edits do
  not move its weights.
- The program detail shows a "Maxes" panel at the top, like the input cells of a spreadsheet. Every max is
  editable there at any point in the block. Planned weights below update as it is edited; an edit affects
  workouts started after it, never one in progress or history. An empty max (the lift had no 1RM) is flagged and
  its sets start without a weight, as a template set with no 1RM does today.
- Weight for a set started from a block slot:
  `weight = roundToStep(program_max × tm% / 100 × set% / 100, unit)`. A rotation, or a template picked directly,
  keeps using `exercise.one_rm_kg` as today.
- Restart (phase 6) offers to take a new snapshot, after optionally updating 1RMs from the test week.
- Optional later: `template_set.percent_basis_exercise_id` for "% of another lift" (pause squat off squat max).
  Left out of the first version; Candito's variations do not need it.

### Program library

- `seed/programs/*.json`, bundled like `seed/library.json`, listed in Programs → "Add from library". Not inserted
  at first run, so existing users get them too and nobody gets clutter. Adding one creates an ordinary, fully
  editable program; the bundled file never changes the user's copy. Adding twice gives "Candito 6 Week (2)".
- Exercises are referenced by name. A name missing from the user's library is created (type guessed as the seed
  does); an archived match is unarchived.
- Format, with `count` expanding to repeated sets to keep files small:

```json
{
  "name": "Candito 6 Week Strength",
  "kind": "BLOCK",
  "trainingMaxPercent": 100,
  "notes": "Source and attribution line.",
  "maxes": ["Back Squat", "Bench Press", "Deadlift"],
  "weeks": [
    {
      "name": "Week 1 – Muscular conditioning",
      "days": [
        {
          "label": "Day 1",
          "exercises": [
            { "exercise": "Back Squat", "rest": 180, "sets": [{ "count": 4, "reps": 6, "percent": 80 }] },
            { "exercise": "Barbell Row", "sets": [{ "count": 3, "reps": 8, "repsMax": 10, "optional": true }] }
          ]
        }
      ]
    }
  ]
}
```

- Candito's numbers are transcribed from the author's free spreadsheet and checked against it by the user; the plan
  does not invent them. Its accessory slots without a % (user's choice) become sets × reps without a percentage.

### UI (React, on the port's components)

- Programs home: kind shown per program; "Add from library" sheet.
- Block program detail: Maxes panel → weeks as collapsible sections → day rows (exercise count, set summary, marker
  on the next day). Tapping a day opens the existing template editor scoped to that owned template.
- Template editor set row: reps field gains an optional upper bound, plus toggles for MR, RPE target and optional,
  folded into the existing one-line summary ("4×4–6 @ 80%", "1×MR @ 85%").
- Workout: next-template card shows "Week 3 · Day 2"; set rows show the prescription chip; optional sets dimmed.
- Bulk editing (phase 5): copy a week, and "adjust % for lift X in week N by ±n" — the two operations a spreadsheet
  user reaches for most.
- Planned sets per muscle: for a block, per week (selectable) instead of per cycle.

### Data, backup, Android

- Web migration 2 in `db/migrations.ts`: `ALTER TABLE … ADD COLUMN` for every column above, `CREATE TABLE
  program_max`, re-scope the template name index. Append-only, no data dropped.
- Backup schema 4: new fields with decode defaults, `programMaxes` list, an upgrade step that is a no-op for old
  files, validation for owned templates (owner exists), block slots (`week` set), `program_max` references.
- **Web only (decided 2026-12-13).** Android is not changed and stays at backup schema 3; it refuses schema-4
  backups with its existing "newer app version" error. The schema comment in `db/schema.ts` stops claiming to
  mirror Room after migration 2, and ARCHITECTURE notes the divergence in phase 7.

## Phases

| # | Phase | Writes | Depends on |
|---|---|---|---|
| 1 | Schema, types, backup v4, tests | `src/db/schema.ts`, `migrations.ts`, `types.ts`, `src/backup/format.ts`, `test/*` | React port done |
| 2 | Set prescription in templates and workouts | `repo/templates.ts`, `repo/sessions.ts`, `ui/program/` set row + editor, `ui/workout/` set row | 1 |
| 3 | Block programs: kind, weeks, owned templates, finite marker, maxes, weight resolution | `repo/programs.ts`, `repo/templates.ts`, `repo/sessions.ts`, `ui/program/ProgramDetail*`, `ui/workout/NextTemplate*` | 1 (2 for display) |
| 4 | Program library and Candito JSON, importer | `seed/programs/*.json`, `repo/programLibrary.ts` (new), `ui/program/` library sheet | 3 |
| 5 | Bulk editing: copy week, adjust % per lift/week; per-week planned sets | `repo/programs.ts`, `ui/program/*` | 3 |
| 6 | End of block: complete state, restart, update 1RMs from the test week or e1RM | `repo/programs.ts`, `ui/workout/*` | 3 |
| 7 | Docs: ARCHITECTURE rules for kinds, ownership, prescriptions, maxes | `ARCHITECTURE.md` | all |

Phases 2 and 3 both write `repo/templates.ts` and `repo/sessions.ts`, so they run one after the other, not in
parallel. Phase 4 can start as soon as phase 3's repo functions exist.

## Coordination with the React port

Answers from the "Svelte to React refactor" session (2026-12-13). Re-read the actual files when the port lands;
design against the code, not `react-port.md`.

- **API frozen** since commit `d59df01`: exported names and parameter lists in `src/repo/*` stay fixed for the rest
  of the port. `sessions.finish`/`skip` already delegate to `programs.nextTemplateId()` / `programs.advance()`, so the
  finite-block marker (phase 3) changes only `programs.ts`. `backup/format.ts` decode/validate is split per table:
  add `programMaxes` as its own decoder/validator.
- **Every new repo function the UI calls goes into `api` in `db/client.ts`** (explicit `bindModule(...)` list per
  module). Each phase that adds repo functions lists the entries it adds.
- **New tables with FK cascades go into the `CASCADES` table in `db/sqlite.ts`**, or live queries miss writes:
  `program_max` (cascades from `program`, `exercise`) and the new `workout_template.program_id` cascade (from
  `program`). `useLiveQuery(tables, load, deps)` lists `program_max` where the Maxes panel and planned weights read it.
- **SetRow is not shared**: `program/SetRow` (planned) and `workout/SetRow` (logged) stay separate. Rep-range, AMRAP
  and RPE parsing extends `domain/numbers.ts` (`parseDecimal`, `parseIntInRange`), never inline.
- **Port patterns to follow**: `NumberField` `onChange(text)` returns false to reject, parents reset with React keys;
  `SortableList` takes `items`, `renderRow`, `onReorder` with `data-grip` grips (reuse for week/day reorder);
  CSS Modules without `:global`; top-bar buttons are `<TopAction/>`; no `useMemo`/`useCallback`/Context without a
  stated reason, effects only to sync with outside systems.
- **Start condition**: the port session messages this one when T9 and R are done. Nothing here starts before that.

## Open decisions

1. ~~Android~~: decided, web only (see Data, backup, Android).
2. ~~Owned template names~~: decided, scoped per program.
3. ~~Start-time maxes~~: decided, snapshot at start, every max editable at any point.

None left open.

## Additions from the Candito spreadsheet (decided 2026-12-13)

The user supplied the author's spreadsheet; `seed/programs/candito-6-week.json` is transcribed from it and every
weight was recomputed against the spreadsheet's own values (225/225/320 lb example). Two things it needs that the
design above did not have:

- **Plate-step offsets.** Many sets are "X% rounded, then one plate step up/down" (+5 lb or +2.5 kg). New column
  `template_set.step_offset INTEGER NOT NULL DEFAULT 0`; JSON field `stepOffset`. Weight for a block slot becomes
  `roundToStep(max × tm% / 100 × set% / 100, unit) + step_offset × stepKg(unit)`. A set with a percentage and an
  offset shows as "80% +1" in summaries. P1 adds the column (and to backup v4), P2 edits and displays it, P3
  applies it in weight resolution. The spreadsheet's week 4 day 2 bench applies "−5" in both units (−2 steps in
  kg); the JSON uses −1 step, matching its lb numbers.
- **Exercise notes.** The MR10, back-off and extra-volume rules are instructions, not sets. New columns
  `template_exercise.notes TEXT NOT NULL DEFAULT ''` and `session_exercise.notes TEXT NOT NULL DEFAULT ''` (copied
  at start, like the prescription); JSON field `notes` on an exercise. Shown under the exercise name in the
  template editor (editable) and in the workout (read-only). P1 adds the columns and backup fields, P2 shows and
  edits them.
- JSON set fields are therefore `count`, `reps`, `repsMax`, `amrap`, `rpe`, `optional`, `percent`, `stepOffset`;
  exercise fields `exercise`, `rest`, `notes`, `sets`. "MR" with no stated minimum is `reps: 1, amrap: true`.
- Exercise names in the file use the app's seed names (`Bench press`, `Overhead press` for the sheet's Military
  Press, `Romanian deadlift` for its "Deadlift variation"); `Weighted pull-up` is created on import. The sheet's
  "Optional exercise 1/2" rows have no named lift, so they are notes on the day's last exercise. Week 6 (choose:
  skip, deload or test) is in the program notes, with the projected-max multipliers.

## Execution

Run by the architect of the React port session on branch `react-port`, one wave at a time. The phases above are the
spec; each task block below names its phase and adds only what a worker needs on top of it. `npm run check` in the
Objective is now `npm run typecheck` and `npm run lint`.

### Shared rules (append to every task prompt)

- Read this whole file once (it is the spec), then do only your task. Read the "Shared rules" of
  `.claude/plans/react-port.md` and follow them, except the rule that freezes repo APIs: this plan may add repo
  functions and parameters, and may extend existing ones where a phase needs it (say which in your report).
- Load the `concise-comments` skill first. Work in `C:\Work\Priv\Stracker\web`. Do not commit, do not switch branches,
  do not touch `android/`. Never add AI attribution; authorship, if ever needed, is `T. Syyrilä`.
- Every new repo function the UI calls goes into `api` in `src/db/client.ts` (the `bindModule(...)` lists). Every new
  table or FK cascade goes into `CASCADES` in `src/db/sqlite.ts`.
- Keep `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` passing. Add tests for every repo and
  domain change. Report in 10 lines or fewer.

### Task graph

| ID | Task | Role | Model | Effort | Wave | Depends on | Writes | Why this tier | Status |
|----|------|------|-------|--------|------|------------|--------|---------------|--------|
| P1 | Schema, types, backup v4 | senior-developer | sonnet | high | 1 | port done | `src/db/schema.ts`, `migrations.ts`, `types.ts`, `sqlite.ts`, `src/backup/format.ts`, `src/repo/backup.ts`, `test/db/*`, `test/domain/backupFormat.test.ts`, `test/repo/backup.test.ts` | migration on user data; backup compatibility | done |
| P2 | Set prescription | developer | sonnet | — | 2 | P1 | `src/domain/numbers.ts`, `src/repo/templates.ts`, `src/repo/sessions.ts`, `src/db/client.ts`, `src/ui/program/*SetRow*`, `src/ui/program/setSummary.ts`, `src/ui/workout/SetRow*`, tests | columns exist; UI along existing rows | done |
| P3 | Block programs | senior-developer | sonnet | high | 3 | P2 | `src/repo/programs.ts`, `templates.ts`, `sessions.ts`, `src/db/client.ts`, `src/ui/program/*`, `src/ui/workout/NextTemplate*`, tests | finite marker, ownership, weight resolution; silent if wrong | done |
| P4 | Program library + importer | developer | sonnet | — | 4 | P3 | `seed/programs/*.json`, `src/repo/programLibrary.ts`, `src/db/client.ts`, `src/db/dispatch.ts`, `src/db/repos.ts`, `src/ui/program/ProgramsHome*`, `src/ui/program/LibrarySheet*`, tests | importer over P3 repo functions | done |
| P5 | Bulk editing + per-week planned sets | developer | sonnet | — | 5 | P3 | `src/repo/programs.ts`, `src/repo/stats.ts` if needed, `src/db/client.ts`, `src/ui/program/ProgramDetail*` and new week components, tests | additive operations on settled model | done |
| P6 | End of block | developer | sonnet | — | 6 | P3, P5 | `src/repo/programs.ts`, `src/db/client.ts`, `src/ui/workout/*`, tests | small state machine on settled model | done |
| P7 | Docs | junior-developer | haiku | — | 7 | P1–P6 | `ARCHITECTURE.md`, `README.md` web sections | prose from this spec; README already done by the README session (6a7c815) | done |
| R2 | Review | code-reviewer | sonnet | — | 7 | P1–P6 | — | lean: once at the end | done, findings fixed |

Phases run one per wave because P2, P3, P5 and P6 all write `repo/programs.ts`, `repo/sessions.ts` or
`db/client.ts`. After each wave the architect runs the four checks and commits.

### P1 — Schema, types, backup v4

Spec: "Program kinds", "Program-owned templates", "Set prescription", "Maxes and weight resolution", "Data,
backup, Android". Migration 2 is appended to `MIGRATIONS` in `src/db/migrations.ts` (append only; `ALTER TABLE …
ADD COLUMN` with defaults; `CREATE TABLE program_max`; replace `index_workout_template_name` with the scoped unique
index). Update `schema.ts` so a fresh database and a migrated one end identical (add a test that compares
`sqlite_master` and `PRAGMA table_info` of both), and change its comment so it no longer claims to mirror Room.
Types in `src/db/types.ts` for every new column. `CASCADES`: `program` → `program_max`, `workout_template`;
`exercise` → `program_max`. Backup schema 4 in `src/backup/format.ts`: new fields with decode defaults, a
`programMaxes` decoder and validator as their own functions, upgrade from 3 is a no-op, validation per the spec;
`repo/backup.ts` reads and writes the new table and columns. Old v1–v3 files must still import (existing tests).

**Acceptance:** migration test from a v1 database with data keeps all rows; fresh == migrated schema; v3 backup
imports; v4 round-trips including `programMaxes`; all four commands pass.

### P2 — Set prescription

Spec: "Set prescription", the set-row bullet of "UI". Parsing for rep ranges ("4-6", "4–6"), AMRAP and RPE target
extends `domain/numbers.ts` with tests. Template editor `program/SetRow` gets the upper bound and the MR / RPE /
optional toggles, folded into `setSummary.ts` ("4×4–6 @ 80%", "1×MR @ 85%"). Starting a workout copies the four
columns into `set_entry`; `workout/SetRow` shows the prescription chip and dims optional sets. Rotation templates
use it too.

### P3 — Block programs

Spec: "Program kinds", "Program-owned templates", "Maxes and weight resolution", the block bullets of "UI".
Owned templates are hidden from template lists and pickers; duplicate deep-copies them, delete removes them. The
marker does not wrap for `BLOCK` (complete when `next_position = slot count`); `sessions.finish/skip` already call
`programs.nextTemplateId()` / `programs.advance()`. Snapshot of maxes on create/start; Maxes panel at the top of
`ProgramDetail`; weeks as collapsible sections; weight resolution for block slots per the spec formula. Next
template card shows "Week N · Day M". Creating a block from scratch in the UI (kind choice on create, add week,
add day) is included.

### P4 — Program library + importer

Spec: "Program library". New repository module `programLibrary` (register it in `db/dispatch.ts`, `db/repos.ts` and
`api`). Bundled JSON loaded like `seed/library.json`. "Add from library" sheet in Programs home. The importer is
tested with a small fixture program. **Candito data:** use the numbers the user supplied in
`seed/programs/candito-6-week.json` if that file exists; otherwise create no Candito file, list the importer as
ready, and say so in the report. Never invent program numbers.

### P5 — Bulk editing + per-week planned sets

Spec: "UI" bulk-editing and planned-sets bullets. Copy a week (deep copy of its owned templates and slots);
adjust % for one lift in one week by ±n (all its percentage sets, clamped to (0, 1000]). Planned sets per muscle per
selectable week for blocks.

### P6 — End of block

Spec: "Program kinds" (complete state), "Maxes" restart bullet, phase 6. Workout screen shows "Program complete"
with Restart (marker to 0, optional new snapshot) and "Update 1RMs" (from the test week's best sets or the e1RM
history, user confirms per lift before writing `exercise.one_rm_kg`).

### P7 — Docs

Spec: phase 7. Web-only divergence (schema, backup v4) noted where ARCHITECTURE/README describe shared data.

### Notes from P1 (for later phases)

- Migration 2 also has `program.notes` and `program_week(program_id, week, name)` (week titles; no row = "Week N"),
  both in backup v4 (`programWeeks`). P3 edits week titles; P4 fills both from the JSON `notes` and week `name`.
- Repo INSERTs rely on column defaults: duplicating a template or program does not copy the new columns yet. P2
  (prescription columns, exercise notes, step offset) and P3 (ownership, weeks, maxes) make the copies complete.

### Notes from P3 (for later phases)

To build a block, call in the worker: `programs.createProgram(name, 'BLOCK')`, `setProgramNotes`,
`setTrainingMaxPercent`, per week `setWeekName`, per day `templates.createTemplate(name, programId)` then
`addExercise` / `updateSet` / `addSet` / `setExerciseNotes`, then `programs.addSlot(programId, templateId, week,
label)`, and `programs.setProgramMax` per listed lift (unset maxes snapshot from 1RMs). `programLibrary` must be
registered in `db/dispatch.ts` and `db/repos.ts`. A finished block shows "Program complete" on the Workout screen;
P6 adds Restart and "Update 1RMs" there.
