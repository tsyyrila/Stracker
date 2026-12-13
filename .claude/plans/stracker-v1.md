# Plan: Stracker v1

**Status:** done · **Profile:** custom (user-set): architect Fable, three builders on `opus` at effort `low`, no separate reviewer

## Objective

Build the first version of Stracker as specified in `ARCHITECTURE.md`, on top of the existing Gradle scaffold.
Finished means: every screen in the Screens table works on the phone, `tools\build.ps1 :app:assembleDebug` and
`tools\build.ps1 :app:testDebugUnitTest` succeed.

## Approach

- Two waves of three parallel builders. Wave 1 lays three foundations that do not depend on each other
  (database and repositories; domain, settings and tests; UI shell and shared components). Wave 2 builds the
  feature screens on the real wave 1 code, one builder per pair of feature areas.
- Wave 1 meets at two pinned contracts only: `SettingsRepository` (T2 produces, T3 consumes) and the feature
  navigation entry points (T3 produces placeholders, wave 2 replaces them).
- DAO and repository files have one owner per wave, so wave 2 builders can add the queries they need without
  colliding.
- Rotation advance: no schema flag. Finishing a session advances the active program's marker when the
  session's `template_id` equals the template in the slot at `next_position`.
- Builders compile with `tools\build.ps1`; they share one working tree, so errors outside their own files
  belong to another builder and are ignored.

## Shared rules (every task)

- Read `ARCHITECTURE.md` first; it is the specification. Mock screens are in `docs/mocks.html`.
- Root package `com.stracker.app`, sources under `app/src/main/java/com/stracker/app/`.
- Kotlin 2.4, Compose with Material 3, Hilt (KSP), Room (KSP), coroutines and Flow. Versions are in
  `gradle/libs.versions.toml`. Do not edit any Gradle file; if a dependency is missing, say so in the report.
- `hiltViewModel()` comes from `androidx.hilt.navigation.compose`. Icons come from
  `androidx.compose.material.icons` (extended set is available).
- Write only the files in your **Writes**. Other builders are editing the rest of the tree at the same time.
- Compile check: `powershell -NoProfile -ExecutionPolicy Bypass -File tools\build.ps1` (default task
  `:app:compileDebugKotlin`; pass other Gradle tasks as arguments). Fix errors in your own files only; errors
  in files outside your Writes belong to another builder, ignore them. Builds may queue behind another
  builder's build; that is normal. Never run `clean`, never stop Gradle daemons.
- Comments: only where the reason is not obvious from the code. No authorship lines, no file headers.
- No git commands that change state: no commit, add, stash, checkout or reset.
- All UI text in English, as string literals (no string resources needed). Dark theme only; never hardcode the
  accent color, use `MaterialTheme.colorScheme`.
- Weights are stored in kg; convert only for display and input.
- Report in ten lines or fewer: what was built, what does not compile or is unfinished, anything you had to
  guess. No diffs.

## Task graph

| ID | Task | Role | Model | Effort | Wave | Depends on | Writes | Why this tier | Status |
|----|------|------|-------|--------|------|------------|--------|---------------|--------|
| T1 | Database, seed, repositories | senior-developer | opus | low | 1 | — | `data/db/**`, `data/repo/**`, `di/DataModule.kt`, `app/src/androidTest/**` | user-set tier | done |
| T2 | Domain, settings, unit tests | senior-developer | opus | low | 1 | — | `domain/**`, `data/settings/**`, `di/SettingsModule.kt`, `app/src/test/**` | user-set tier | done |
| T3 | UI shell and shared components | senior-developer | opus | low | 1 | — | `ui/AppRoot.kt`, `ui/common/**`, `MainActivity.kt`, `ui/*/​*Nav.kt` placeholders | user-set tier | done |
| T4 | Library, settings, backup | senior-developer | opus | low | 2 | T1–T3 | `ui/library/**`, `ui/settings/**`, `data/backup/**`, `LibraryDao`, `BackupDao`, `LibraryRepository` | user-set tier | done |
| T5 | Workout and history | senior-developer | opus | low | 2 | T1–T3 | `ui/workout/**`, `ui/history/**`, `SessionDao`, `SessionRepository` | user-set tier | done |
| T6 | Programs, templates, stats | senior-developer | opus | low | 2 | T1–T3 | `ui/program/**`, `ui/stats/**`, `TemplateDao`, `ProgramDao`, `BodyweightDao`, `StatsDao` and their repositories | user-set tier | done |

No two tasks in one wave write the same file.

## Tasks

### T1 — Database, seed, repositories

**Writes:** `data/db/**`, `data/repo/**`, `di/DataModule.kt`, `app/src/androidTest/**` · **Reads:**
`ARCHITECTURE.md` (Data model, Rules, Starting a workout, Data safety), `seed/library.json`, `app/build.gradle.kts`

**Goal:** the complete Room database with seeding, and repositories exposing everything the screens need.

**Contract**

- Entities in `data/db/entity/`, one per table in the ER diagram, named `MuscleGroupEntity`,
  `ExerciseEntity`, `ExerciseMuscleEntity`, `WorkoutTemplateEntity`, `TemplateExerciseEntity`,
  `TemplateSetEntity`, `ProgramEntity`, `ProgramSlotEntity`, `WorkoutSessionEntity`, `SessionExerciseEntity`,
  `SetEntryEntity`, `BodyweightEntryEntity`. Table and column names exactly as in the diagram (snake_case),
  Kotlin properties in camelCase, `id: Long = 0` autogenerated. `enum class MuscleRole { PRIMARY, SECONDARY }`.
  Every entity is also `@Serializable` (kotlinx.serialization) so backup can write the rows as they are;
  supply serializers for `Instant` and `LocalDate` in `data/db/Serializers.kt` (ISO 8601 strings).
- Type converters: `java.time.Instant` as epoch milliseconds, `java.time.LocalDate` as ISO `YYYY-MM-DD` text.
- Foreign keys with indices. Deleting a template sets `workout_session.template_id` to null; children of a
  template, program, session or session exercise cascade. Exercise and muscle references from history
  restrict deletion.
- `StrackerDatabase` version 1, `exportSchema = true`, no destructive fallback.
- DAOs in `data/db/dao/`: `LibraryDao` (muscles, exercises, exercise–muscle mapping), `TemplateDao`
  (templates, template exercises, template sets), `ProgramDao`, `SessionDao` (sessions, session exercises,
  set entries), `BodyweightDao`, `StatsDao` (read-only queries over completed sets: per exercise for the e1RM
  graph, and in a date range joined with exercise ids for weekly load), `BackupDao` (read every table in
  full, delete every table, insert lists into every table). Observing queries return `Flow`.
- Repositories in `data/repo/`, concrete `@Singleton` classes with `@Inject` constructors, no interfaces:
  `LibraryRepository`, `TemplateRepository`, `ProgramRepository`, `SessionRepository`,
  `BodyweightRepository`, `StatsRepository`.
- Seeding: on first database creation, insert the muscles and exercises from the asset `library.json`
  (the build already packages `seed/library.json` as that asset). Must be done before the first query returns.

**Steps**

1. Entities, converters, DAOs, database.
2. Seeding from the asset.
3. Repositories with: full CRUD and reorder for library, templates (including Duplicate) and programs;
   archive instead of delete when history references the row, hard delete otherwise; one active program at a
   time; `ProgramRepository.advance()` and `skip()` with wrap-around; reordering or removing slots keeps the
   marker on the same template where possible. `SessionRepository` needs only basic CRUD, observing
   in-progress and finished sessions, and a session-with-exercises-and-sets relation class; starting and
   finishing workouts is added in wave 2. `BodyweightRepository`: upsert per calendar day, observe, delete.
4. `DataModule` providing the database and DAOs to Hilt.
5. Instrumented tests in `app/src/androidTest/` for seeding, the unique constraints and the rotation marker
   rules, using an in-memory database. Write them; do not run them.

**Acceptance**

- `tools\build.ps1` reports no errors in the Writes
- `tools\build.ps1 :app:kspDebugKotlin` succeeds for Room (schema JSON appears in `app/schemas/`)

**Out of scope**

- Domain calculations, settings, any UI, backup file format, starting a workout from a template

### T2 — Domain, settings, unit tests

**Writes:** `domain/**`, `data/settings/**`, `di/SettingsModule.kt`, `app/src/test/**` · **Reads:**
`ARCHITECTURE.md` (Derived statistics, Units, Theme, Time, Settings)

**Goal:** the pure Kotlin calculators with unit tests, and the DataStore-backed settings.

**Contract** (exact; T3 compiles against the settings part)

```kotlin
package com.stracker.app.domain.units
enum class WeightUnit { KG, LB }

package com.stracker.app.domain.e1rm
enum class E1rmFormulaId { EPLEY }

package com.stracker.app.data.settings
data class Settings(
    val unit: WeightUnit = WeightUnit.KG,
    val highlightColor: Int = 0xFF378ADD.toInt(),   // ARGB, alpha always FF
    val weekStart: java.time.DayOfWeek = java.time.DayOfWeek.MONDAY,
    val e1rmFormula: E1rmFormulaId = E1rmFormulaId.EPLEY,
)
interface SettingsRepository {
    val settings: kotlinx.coroutines.flow.Flow<Settings>
    suspend fun setUnit(unit: WeightUnit)
    suspend fun setHighlightColor(argb: Int)
    suspend fun setWeekStart(day: java.time.DayOfWeek)
    suspend fun setE1rmFormula(formula: E1rmFormulaId)
    suspend fun replaceAll(settings: Settings)   // used by backup import
}
```

`SettingsModule` binds `SettingsRepository` to a DataStore Preferences implementation as a singleton.

**Steps**

1. `domain/units`: kg/lb conversion, step size (2.5 kg, 5 lb), rounding a kg value to the nearest step of the
   display unit, parsing and formatting for display without drift (225 lb entered shows as 225 lb), with at
   most the decimals needed.
2. `domain/e1rm`: `E1rmFormula` interface, Epley, lookup by `E1rmFormulaId`, and a calculator turning
   completed sets into one point per session (best e1RM; warmups and sets above 12 reps excluded). Inputs are
   plain data classes defined in this package, with no Room types.
3. `domain/load`: weekly load calculator per the architecture (1.0 primary, 0.5 secondary as constants;
   weighted set count and volume; weeks from `LocalDate` and a week start day; a helper that sums the planned
   sets per muscle for a list of template exercises, for the program screen). Plain input types.
4. `domain/bodyweight`: 7-day moving average series, range filtering (1 month, 3 months, 6 months, 1 year,
   all) and the change figure.
5. `domain/color`: parse and format `#RRGGBB`, validate R, G, B 0–255, and pick black or white content color
   from luminance.
6. Settings implementation and Hilt module.
7. JUnit 4 tests in `app/src/test/` for units, e1RM, weekly load, bodyweight trend and color parsing.

**Acceptance**

- `tools\build.ps1 :app:testDebugUnitTest` shows all tests in `domain` passing (failures caused by another
  builder's uncompilable files do not count against this task; say so in the report)
- The contract above is implemented with exactly those names and signatures

**Out of scope**

- Room, repositories over the database, any Compose code

### T3 — UI shell and shared components

**Writes:** `ui/AppRoot.kt`, `ui/common/**`, `MainActivity.kt`, and one placeholder file per feature:
`ui/workout/WorkoutNav.kt`, `ui/history/HistoryNav.kt`, `ui/program/ProgramNav.kt`, `ui/stats/StatsNav.kt`,
`ui/library/LibraryNav.kt`, `ui/settings/SettingsNav.kt` · **Reads:** `ARCHITECTURE.md` (Theme, Screens),
`docs/mocks.html`, existing `MainActivity.kt` and `ui/common/theme/Theme.kt`, the T2 contract in this plan

**Goal:** the navigation frame, the theme driven by the highlight color, and the shared components the
feature screens will be built from.

**Contract**

Each feature owns its navigation. The placeholder files have exactly this shape (shown for workout; the
others follow it with their own names), and wave 2 replaces their contents:

```kotlin
package com.stracker.app.ui.workout
object WorkoutRoutes { const val ROOT = "workout" }
fun NavGraphBuilder.workoutGraph(navController: NavHostController) { /* composable(WorkoutRoutes.ROOT) { placeholder } */ }
```

| Feature | Object | ROOT | Function |
|---|---|---|---|
| workout | `WorkoutRoutes` | `"workout"` | `workoutGraph` |
| history | `HistoryRoutes` | `"history"` | `historyGraph` |
| program | `ProgramRoutes` | `"programs"` | `programGraph` |
| stats | `StatsRoutes` | `"stats"` | `statsGraph` |
| library | `LibraryRoutes` | `"library"` | `libraryGraph` |
| settings | `SettingsRoutes` | `"settings"` | `settingsGraph` |

`AppRoot` hosts one `NavHost` (start `WorkoutRoutes.ROOT`) calling the six graph functions, and a bottom
navigation bar with Workout, History, Programs, Stats, shown only on those four root routes. Screens draw
their own top bar with the shared component.

Shared components in `ui/common/` (stateless, no repository or Room types):

```kotlin
@Composable fun StrackerTopBar(title: String, onBack: (() -> Unit)? = null, actions: @Composable RowScope.() -> Unit = {})
@Composable fun RootActions(navController: NavHostController)      // Library and Settings icon buttons for root screens
data class PickerItem(val id: Long, val name: String, val detail: String? = null)
@Composable fun PickerDialog(title: String, items: List<PickerItem>, onPick: (Long) -> Unit, onDismiss: () -> Unit)  // searchable list
@Composable fun ConfirmDialog(title: String, text: String, confirmLabel: String, onConfirm: () -> Unit, onDismiss: () -> Unit)
@Composable fun TextInputDialog(title: String, initial: String, label: String, onConfirm: (String) -> Unit, onDismiss: () -> Unit)
@Composable fun DecimalField(value: Double?, onValueChange: (Double?) -> Unit, modifier: Modifier = Modifier, label: String? = null, suffix: String? = null)
@Composable fun IntField(value: Int?, onValueChange: (Int?) -> Unit, modifier: Modifier = Modifier, label: String? = null)
@Composable fun StepperField(value: Double?, step: Double, onValueChange: (Double?) -> Unit, modifier: Modifier = Modifier, suffix: String? = null)  // minus, field, plus
@Composable fun EmptyState(text: String, modifier: Modifier = Modifier)
@Composable fun SectionHeader(text: String, modifier: Modifier = Modifier)
```

**Steps**

1. `StrackerTheme(highlightArgb: Int, content)`: dark scheme only, `primary` and its container tones derived
   from the highlight color, on-colors chosen from luminance. Keep it in `ui/common/theme/Theme.kt`.
2. `MainActivity`: inject `SettingsRepository`, collect `settings`, pass the highlight color to the theme,
   show `AppRoot`.
3. `AppRoot`, the six placeholder navigation files, the shared components above.

**Acceptance**

- `tools\build.ps1` reports no errors in the Writes (references to `SettingsRepository` may fail until T2
  has written it; recheck before reporting)
- Every name in the contract exists with exactly that signature

**Out of scope**

- Any real feature screen, any repository or database access beyond `SettingsRepository`

### T4 — Library, settings, backup

**Writes:** `ui/library/**`, `ui/settings/**`, `data/backup/**`, and additions to `data/db/dao/LibraryDao.kt`,
`data/db/dao/BackupDao.kt`, `data/repo/LibraryRepository.kt` · **Reads:** `ARCHITECTURE.md` (Screens, Theme,
Data safety, Backup file format, Estimated 1RM), `docs/mocks.html`, `ui/common/**`, `data/repo/**`,
`data/settings/**`, `domain/**`

**Goal:** the Library screens, the Settings screens including 1RM per exercise, and backup export and import.

**Steps**

1. Library (`libraryGraph`, replacing the placeholder): exercises and muscles tabs; create, rename, notes,
   archive or delete per the Archive rule; primary and secondary muscles per exercise.
2. Settings (`settingsGraph`): unit, highlight color (preset swatches, hex field, R/G/B fields kept in sync,
   inline error on invalid input), week start day, e1RM formula, backup export and import.
3. Settings – 1RM per exercise: searchable list, editable 1RM in the display unit, current estimate beside it
   (from `StatsRepository` and `domain/e1rm`), a button to adopt the estimate.
4. Backup in `data/backup/`: export and import of the JSON format in the architecture through the system file
   picker (`ActivityResultContracts.CreateDocument` / `OpenDocument`), file name
   `stracker-backup-YYYY-MM-DD.json`. Validate the whole file before writing, replace everything in one
   transaction, refuse a `schemaVersion` newer than the database version, confirm before import.

**Acceptance**

- `tools\build.ps1` reports no errors in the Writes
- Route constants and graph function names are unchanged from the placeholders

**Out of scope**

- Workout, history, program, template and stats screens; DAO and repository files owned by T5 and T6 (read
  them, do not edit them)

### T5 — Workout and history

**Writes:** `ui/workout/**`, `ui/history/**`, and additions to `data/db/dao/SessionDao.kt`,
`data/repo/SessionRepository.kt` · **Reads:** `ARCHITECTURE.md` (Rules, Starting a workout from a template,
Screens, Units), `docs/mocks.html`, `ui/common/**`, `data/repo/**`, `data/settings/**`, `domain/units/**`

**Goal:** starting, logging and finishing workouts, and the editable history.

**Steps**

1. In `SessionRepository`: start from a template (instantiate per "Starting a workout from a template",
   including the fallback weights and rounding to the current unit's step), start freestyle, every edit of
   the in-progress session written at once (weights, reps, RPE, warmup flag, completed tick, add, remove and
   reorder sets and exercises, replace an exercise), finish (delete uncompleted sets, set `finished_at`, and
   call `ProgramRepository.advance()` when the session's template is the one in the active program's next
   slot), discard. Only one session in progress at a time.
2. Workout screen (`workoutGraph`): when idle, the next template in the rotation with Start and Skip, the
   other templates, and freestyle; when a session is in progress, the active workout editor. The in-progress
   session survives the app being killed.
3. History (`historyGraph`): list of finished sessions newest first, session detail, edit any set or exercise
   of a past session, delete a session with confirmation.

**Acceptance**

- `tools\build.ps1` reports no errors in the Writes
- Route constants and graph function names are unchanged from the placeholders

**Out of scope**

- Template and program editing, stats, library, settings; DAO and repository files owned by T4 and T6 (read
  them, do not edit them; if you need a query on their tables, add it to `SessionDao`)

### T6 — Programs, templates, stats

**Writes:** `ui/program/**`, `ui/stats/**`, and additions to `data/db/dao/TemplateDao.kt`, `ProgramDao.kt`,
`BodyweightDao.kt`, `StatsDao.kt` and `data/repo/TemplateRepository.kt`, `ProgramRepository.kt`,
`BodyweightRepository.kt`, `StatsRepository.kt` · **Reads:** `ARCHITECTURE.md` (Rules, Derived statistics,
Screens), `docs/mocks.html`, `ui/common/**`, `data/repo/**`, `data/settings/**`, `domain/**`

**Goal:** the program rotation and template editor, and the three statistics screens.

**Steps**

1. Programs (`programGraph`): programs list with one active; rotation as an ordered list of templates with
   the next one marked; add, remove, reorder slots; planned sets per muscle for one full cycle
   (`domain/load`). Templates: list, editor with exercises and per-set reps, percentage of 1RM and warmup
   flag, reorder, duplicate, archive or delete per the Archive rule.
2. Stats (`statsGraph`) with three tabs: e1RM line graph per exercise; weekly load bars per muscle for a
   selected week with a trend over weeks; bodyweight log with today's entry, graph with range and axis-scale
   options, moving average line, change figure, editable entry list.
3. Charts use Vico (`com.patrykandpatrick.vico:compose-m3` 3.4.0). Its API may differ from what you
   remember: let the compiler tell you. If two attempts do not compile, draw the chart with a Compose
   `Canvas` instead and say so in the report.

**Acceptance**

- `tools\build.ps1` reports no errors in the Writes
- Route constants and graph function names are unchanged from the placeholders

**Out of scope**

- Workout, history, library, settings; DAO and repository files owned by T4 and T5 (read them, do not edit
  them; if you need a query on their tables, add it to `StatsDao`)

### T7 — CSV workout import

**Writes:** `domain/csvimport/**`, `data/csvimport/**`, `ui/settings/CsvImport*.kt`, additions to
`ui/settings/SettingsNav.kt` and `ui/settings/SettingsScreens.kt`, additions to `data/db/dao/SessionDao.kt`
and `data/db/dao/LibraryDao.kt` if a query is missing, `app/src/test/java/com/stracker/app/domain/CsvImportTest.kt`
· **Reads:** `ARCHITECTURE.md`, `import/conversion-rules.md` (Output format section: that is the file format),
`data/backup/**` (the existing import as a pattern), `data/repo/**`, `data/db/**`, `ui/settings/**`,
`ui/common/Components.kt`, `domain/units/Units.kt`

**Goal:** import workout history from a CSV file, merging it into the existing data, with a preview before
anything is written.

**Contract — file format**

- Text file, UTF-8, an optional BOM is skipped. First line is a header. The separator is detected from the
  header line: `;`, `,` or tab. Fields may be quoted with `"` (doubled quote inside).
- Columns are found by header name, case-insensitive, in any order; unknown columns are ignored:
  `date` (required), `exercise` (required), `workout`, `set`, `weight`, `unit`, `reps`, `rpe`, `warmup`, `note`.
- `date`: `YYYY-MM-DD` or `D.M.YYYY` (Excel in Finnish rewrites dates to the second form).
- `weight`, `rpe`: decimal comma or decimal point. `unit`: `kg` or `lb`, empty means kg; lb is converted to
  kg for storage. `reps`: whole number 1–999. `rpe`: 1–10. `warmup`: `1`, `true`, `yes`, `x` mean warmup.
- A row with `reps` empty is not a set: it only contributes text to the session notes.
- A row that fails validation is rejected with its line number and a reason; the rest still imports.

**Contract — behaviour**

- Rows group into sessions by `date` + `workout` (trimmed, case-insensitive). Exercise order in a session is
  the order of first appearance; set order is file order.
- Each session becomes a finished `workout_session`: `template_id` null, `local_date` = the date,
  `started_at` = `finished_at` = that date at 12:00 in the device time zone, all sets `is_completed` true.
- Session notes: the workout name on the first line if there is one, then one line per distinct note as
  `Exercise: note` in file order (a note repeated on several sets of one exercise appears once). Rows without
  reps appear as `Exercise: <weight and unit if given> <note>`.
- A session with no valid sets is not created; the preview counts these.
- Duplicate protection: a session is skipped when a finished session on the same `local_date` already has
  exactly the same sequence of (exercise, weight, reps) sets. Importing a file twice adds nothing.
- Exercise matching: by name, case-insensitive, against all exercises including archived ones. Names with no
  match are listed in the preview, each defaulting to "create new exercise" (no muscles assigned) and
  changeable to an existing exercise with `PickerDialog`.
- Everything is written in one `db.withTransaction`. Nothing is written before the user confirms.

**Steps**

1. `domain/csvimport`: pure Kotlin parser and grouping (no Android or Room types): text in; sessions, rows
   without reps, and rejected rows out. Unit tests for separators, decimal comma, both date forms, quoting,
   BOM, a row without reps, rejected rows, grouping and note building.
2. `data/csvimport/CsvImporter`: builds the preview (matching, duplicates) and performs the import.
3. UI: in Settings, under Backup, a button "Import workouts from CSV" opening the system file picker
   (`OpenDocument` with `text/*`, `text/csv`, `text/comma-separated-values`, `application/vnd.ms-excel`,
   `*/*`), then a preview screen on route `settings/csv-import`: file name, date range, number of sessions to
   add, duplicates skipped, sessions without sets, number of sets, the unmatched exercise names with their
   mapping control, and the rejected rows (line number, reason; show the first 50 and a count). Buttons
   Import and Cancel. After import, a result message and back to Settings. Reading and parsing run off the
   main thread; the file may hold a few thousand rows.

**Acceptance**

- `tools\build.ps1 :app:assembleDebug :app:testDebugUnitTest` succeeds, including the new tests
- Existing routes and screens are unchanged apart from the new button

**Out of scope**

- Importing templates, programs or bodyweight; any change to the backup format or the database schema
