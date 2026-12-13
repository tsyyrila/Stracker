# Plan: UI round 2 – compound/isolation rules, folding, history, library, exercise weekly stats

**Status:** done · **Profile:** full (all workers on `opus`, by user request)

## Objective

Thirteen UI changes from device testing on the Pixel: compound and isolation exercises behave differently in
templates and workouts, template sets fold, the library and history get structure and colour, the active
workout shows the previous performance and hides RPE until wanted, nothing sits under the system navigation
bar, and Stats gets weekly sets / volume / weight per exercise. Finished = debug build compiles, unit tests
pass, app installed on the Pixel and each item checked on screen.

## Approach

- No schema change. Isolation rules are enforced in the UI and in the repositories (percent and rest are
  written as null for isolation), not by new columns.
- System bar insets are fixed once in `AppRoot.kt`, not per screen.
- Five tasks in one wave with disjoint files. Workers do not run Gradle (parallel builds in one checkout
  collide); the architect builds after the wave and routes compile errors back.
- The architect updates `ARCHITECTURE.md` after the wave from the workers' reports.

## Task graph

| ID | Task | Role | Model | Effort | Wave | Depends on | Writes | Why this tier | Status |
|----|------|------|-------|--------|------|------------|--------|---------------|--------|
| T1 | Template editor | developer | opus | — | 1 | — | `ui/program/TemplateEditorScreen.kt`, `ui/program/ProgramViewModels.kt`, `data/repo/TemplateRepository.kt`, `data/db/dao/TemplateDao.kt` | user asked for opus | done |
| T2 | Active workout | senior-developer | opus | — | 1 | — | `ui/workout/SessionEditor.kt`, `ui/workout/WorkoutNav.kt`, `data/repo/SessionRepository.kt`, `data/db/dao/SessionDao.kt`, `timer/RestTimer.kt` | several behaviours in the logging path | done |
| T3 | Library + insets | developer | opus | — | 1 | — | `ui/library/*`, `data/repo/LibraryRepository.kt`, `data/db/dao/LibraryDao.kt`, `ui/AppRoot.kt`, `ui/common/Components.kt`, `ui/workout/RestTimerBar.kt`, `MainActivity.kt` | user asked for opus | done |
| T4 | History | developer | opus | — | 1 | — | `ui/history/*`, new `data/db/dao/HistoryDao.kt`, `data/db/StrackerDatabase.kt`, `di/DataModule.kt` | user asked for opus | done |
| T5 | Exercise weekly stats | developer | opus | — | 1 | — | `ui/stats/*`, `data/db/dao/StatsDao.kt`, `data/repo/StatsRepository.kt`, new files under `domain/load/`, new test under `app/src/test/` | user asked for opus | done |

All paths are under `app/src/main/java/com/stracker/app/` unless they start with `app/`.

## Rules for every task

- Read `ARCHITECTURE.md` first. Kotlin, Compose Material 3, Hilt, Room; follow the style of the file you edit.
- Write only the files in your **Writes**. If you need a change elsewhere, do not make it: say so in the report.
  Shared composables you need go in your own files as `private`, not in `ui/common/` (T3 owns `Components.kt`).
- No Room schema change: no new columns, tables or version bump. New `@Query` methods are fine.
- Do not run Gradle, do not commit, do not edit `ARCHITECTURE.md`. The architect builds after the wave, so
  check imports and signatures carefully by reading.
- No colour is hardcoded: use `MaterialTheme.colorScheme` (the accent is a user setting, the app is dark only).
- Comments only where the why is not obvious. Any authorship field carries `T. Syyrilä`, never an AI name.
- Exercise type is `ExerciseEntity.type` (`domain/exercise/ExerciseType.kt`: COMPOUND / ISOLATION).
- Report in ten lines or fewer: what changed, anything not done, and any rule in `ARCHITECTURE.md` that is now
  different.

## Tasks

### T1 — Template editor

**Goal:** isolation exercises in a template take only sets and reps; compound exercises keep 1RM percentages
and rest, with their sets folded by default.

**Steps**

1. Compound exercise card: sets are folded by default. Folded, the card shows the header (name, 1RM, rest,
   move/replace/remove buttons) and a one-line summary of the sets, e.g. `3 sets · 5 @ 65%, 5 @ 75%, 3 @ 85%`.
   Tapping the summary (or a chevron) opens the set configuration exactly as it is today; tapping again folds
   it. Fold state is per template exercise and survives rotation (`rememberSaveable`). A newly added exercise
   opens unfolded.
2. Isolation exercise card: no 1RM line, no rest line and no rest picker. The whole configuration is two
   number fields, **Sets** and **Reps**, always visible (nothing to fold). Sets changes the number of
   `TEMPLATE_SET` rows (1–20); Reps writes the same reps to every row. Initial values come from the existing
   rows (count, and reps of the first).
3. Data rules, enforced in `TemplateRepository`: template sets of an isolation exercise always have
   `percentOf1rm = null`, and its `TEMPLATE_EXERCISE.restSeconds` is null. Apply this when an isolation
   exercise is added, when an exercise is replaced by an isolation one, and on duplicate. Opening a template
   that still holds old isolation rows with percentages must show them as sets × reps and clear the
   percentages and rest on the first edit of that exercise (or on open, your choice).
4. Do not add bottom padding for the system navigation bar; T3 fixes insets app-wide.

**Acceptance**

- Compound card folds and unfolds; summary matches the sets.
- Isolation card shows only Sets and Reps; database rows have null percent and null rest.

**Out of scope:** the started workout (T2), the exercise picker dialog in `ui/common`.

### T2 — Active workout

**Goal:** the started workout treats isolation exercises without percentages or rest timers, shows what was
done last time, and keeps RPE out of the way until it is wanted.

**Steps**

1. Starting a workout from a template (`SessionRepository`): for an isolation exercise never compute weight
   from 1RM × percentage, even if an old template row still has a percentage; use the existing fallback (same
   set number in the last completed session of that exercise, else empty). `SESSION_EXERCISE.rest_seconds` is
   null for isolation exercises.
2. Weights stay fully editable for isolation exercises in the workout, as for compound ones.
3. Rest timer: completing a set of an isolation exercise starts no timer. The rest-time control on the
   exercise card is shown only for compound exercises. A running timer from an earlier compound set is left
   alone.
4. Previous performance: in the **active** workout each exercise shows the sets of the last completed session
   that contained that exercise (not the session being logged), matched by set number: next to or under each
   set row a dim `Last: 80 kg × 5` (with `RPE 8` when it was recorded), in the current unit. Sets beyond the
   previous count show nothing; an exercise never done before shows nothing. Use completed, non-warmup-agnostic
   data: match by position among that session's sets. It must update when the exercise is replaced. Not shown
   when a past session is edited from History.
5. RPE is optional: the RPE field is hidden by default. Each exercise card gets a small `RPE` toggle; when on,
   the RPE field appears on that exercise's set rows. It starts on if any set of that exercise already has an
   RPE. This applies to the History edit view as well, since it shares the editor.
6. Do not add bottom padding for the system navigation bar and do not edit `RestTimerBar.kt`; T3 owns both.

**Acceptance**

- A template with an isolation exercise starts with no percentage-derived weight and no rest timer on its sets.
- "Last:" values appear for an exercise with history and are absent in History editing.
- RPE fields appear only after the toggle, or when values exist.

**Out of scope:** template editor (T1), history list (T4).

### T3 — Library and system bar insets

**Goal:** the library separates compound and isolation exercises and hides archived rows by default; no screen
has content under the Android navigation bar.

**Steps**

1. Library, exercise list: a Compound / Isolation switch at the top, the same pattern as the 1RM list in
   `ui/settings/SettingsScreens.kt` (read it, do not edit it). Compound is selected first.
2. Library: a `Show archived` option, off by default, for both exercises and muscles. Off = archived rows are
   not listed. Put it where it does not crowd the list (top-bar overflow menu or a filter chip).
3. Insets. `MainActivity` calls `enableEdgeToEdge()` and `AppRoot.kt` passes zero `contentWindowInsets`, so on
   every screen without the bottom navigation bar (template editor, library, settings, session detail, active
   workout, CSV import, …) the last buttons and list items sit under the system navigation bar. Fix it once in
   `AppRoot.kt`: when the app's `NavigationBar` is not shown, pad the `NavHost` by the system navigation bar
   inset; when it is shown it already covers the inset, so no double padding. Also make sure a focused text
   field is not covered by the keyboard (`imePadding` or the manifest's adjust mode — check
   `app/src/main/AndroidManifest.xml`, read only). Then read every screen's bottom edge, including
   `RestTimerBar.kt` and dialogs in `Components.kt`, and remove any padding that would now be applied twice.
   Top insets are handled by `StrackerTopBar`; leave them unless they are wrong.

**Acceptance**

- Library shows compound or isolation exercises by the switch; archived rows appear only with the option on.
- With gesture or 3-button navigation, the last item of every scrolling screen can be scrolled fully above the
  system bar, with no doubled gap on the four tab screens.

**Out of scope:** files under `ui/program`, `ui/history`, `ui/stats`, `ui/settings` and the other
`ui/workout` files — if one of them needs an inset change that `AppRoot.kt` cannot give, report it.

### T4 — History

**Goal:** the history list is grouped by year and uses colour.

**Steps**

1. Group sessions by the year of `local_date`, newest year first. Each year is a header row showing the year
   and its number of workouts; tapping it opens or closes that year. **All years are collapsed by default.**
   Open state survives rotation and returning from a session detail.
2. Colour and structure for the rows, all from `MaterialTheme.colorScheme` (primary, primaryContainer,
   secondary/tertiary tones, surface variants): for example a date badge (day and month) in a
   primary-container tile, the template name or "Freestyle" as the title, and a line with duration, exercise
   count, completed set count and total volume in the current unit. Year headers stand out from rows. Keep it
   readable on a dark theme with any accent colour.
3. If the summaries need data the current queries do not give, add a `HistoryDao` with read-only queries
   (completed sets only) and register it in `StrackerDatabase.kt` and `di/DataModule.kt` without changing the
   schema version. Do not edit `SessionDao.kt` or `SessionRepository.kt` (T2 owns them); a small
   `HistoryRepository` in `ui/history/` or a direct DAO injection in the view model is fine.
4. Session detail and editing keep working as they do now.

**Acceptance**

- History opens with only year headers; tapping one lists that year's sessions with coloured rows.

**Out of scope:** the session editor composables in `ui/workout`.

### T5 — Weekly sets, volume and weight per exercise

**Goal:** beside the weekly load per muscle group, Stats can show one exercise week by week.

**Steps**

1. In the Weekly load tab of `StatsScreen.kt` add a `Muscle groups | Exercise` switch. Muscle groups is the
   current view, unchanged.
2. Exercise mode: an exercise picker (reuse the picker with compound/isolation chips that the e1RM tab uses)
   and a metric choice `Sets | Volume | Weight`, then a bar or line chart with one value per week, using the
   existing Vico helpers in `Charts.kt`, plus a short list of the recent weeks with all three figures.
   - Sets = completed non-warmup sets that week.
   - Volume = Σ weight × reps of those sets, in the current unit.
   - Weight = heaviest completed non-warmup set that week, in the current unit.
   Weeks follow the week start day from settings and are keyed by `local_date`, as the muscle load does
   (`domain/load/WeeklyLoad.kt`). Weeks with no sets inside the range show as zero for Sets and Volume and as a
   gap (or carried nothing) for Weight. Show the last 12 weeks by default, with an option for all.
3. The weekly aggregation is pure Kotlin in a new file under `domain/load/` with a plain unit test under
   `app/src/test/java/com/stracker/app/domain/` (weeks split on the configured start day, warmups and
   uncompleted sets excluded, empty weeks).
4. Query additions go in `StatsDao.kt` / `StatsRepository.kt`.

**Acceptance**

- The new unit test passes (the architect runs it).
- Exercise mode shows weekly sets, volume and top weight for the picked exercise.

**Out of scope:** the e1RM and bodyweight tabs, other than reusing their picker.
