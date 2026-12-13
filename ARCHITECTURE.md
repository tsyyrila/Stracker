# Stracker – architecture

Stracker is a personal Android app for logging strength training: program design, workout logging, history, estimated
1RM trends and weekly load per muscle group. Single user, single phone, fully offline.

## Scope

In the first version:

- A 1RM per exercise, set by the user
- Workout templates: reusable workouts holding exercises whose sets each have reps and a percentage of 1RM; weights
  are filled in when a workout is started, and the started workout is fully editable
- Program designer: a rotation, an ordered list of templates stepped through one workout at a time
- Workout logging, from the next template in the rotation, any other template, or freestyle
- Workout history, editable
- Estimated 1RM graph per exercise
- Weekly load per muscle group
- Bodyweight log with a graph and selectable time range and axis scale
- User-editable exercise library and muscle library, with muscle targeting per exercise
- Settings: kg/lb toggle, highlight color, week start day, e1RM formula
- Backup export and import

Left out for now: bodyweight and assisted exercises (the bodyweight log is in, but exercises do not use it yet), supersets, plate calculator, any language
other than English, any server or account.

## Platform and distribution

| Item | Choice |
|---|---|
| App name | Stracker |
| Application ID | `com.stracker.app` |
| Target device | Google Pixel 10 |
| Compile / target SDK | 37 (Android 17) |
| Minimum SDK | 33 |
| Distribution | Debug build installed over USB with `adb`; no Play Store |
| Signing | Auto-generated debug key. Back up `~/.android/debug.keystore`: a different key forces an uninstall, which wipes the data |

## Technology

| Concern | Choice |
|---|---|
| Language | Kotlin |
| UI | Jetpack Compose, Material 3, single activity |
| Navigation | Navigation Compose |
| State | ViewModel + `StateFlow` |
| Database | Room (SQLite), KSP |
| Settings | DataStore Preferences |
| Dependency injection | Hilt |
| Charts | Vico |
| Backup format | JSON via kotlinx.serialization |
| Async | Coroutines + Flow |

## Layers

```
UI            Compose screens, one ViewModel per screen
Domain        Pure Kotlin: e1RM calculator, weekly load calculator, unit conversion
Data          Repositories -> Room DAOs, DataStore, backup import/export
```

- The UI observes `Flow`s from repositories, so every screen updates when the data changes.
- Domain code has no Android dependencies and is covered by plain unit tests.
- One Gradle module (`app`) in the Gradle project under `android/`. Packages:

```
app/
  data/
    db/          entities, DAOs, database, migrations
    repo/        repositories
    settings/    DataStore wrapper
    backup/      JSON export and import
  domain/
    e1rm/        formula interface + Epley
    load/        weekly load calculator
    units/       kg/lb conversion and rounding
  ui/
    workout/     active workout
    history/     session list and detail
    program/     program rotation, workout templates
    stats/       e1RM graph, weekly load
    library/     exercises and muscles
    settings/
    common/      shared components, theme
```

## Data model

```mermaid
erDiagram
  MUSCLE_GROUP ||--o{ EXERCISE_MUSCLE : "targeted by"
  EXERCISE ||--o{ EXERCISE_MUSCLE : targets
  WORKOUT_TEMPLATE ||--o{ TEMPLATE_EXERCISE : plans
  TEMPLATE_EXERCISE ||--o{ TEMPLATE_SET : has
  EXERCISE ||--o{ TEMPLATE_EXERCISE : "planned in"
  PROGRAM ||--o{ PROGRAM_SLOT : has
  WORKOUT_TEMPLATE ||--o{ PROGRAM_SLOT : "placed in"
  WORKOUT_TEMPLATE |o--o{ WORKOUT_SESSION : "started from"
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
    string type "COMPOUND or ISOLATION"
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
  }
  PROGRAM_SLOT {
    long id PK
    long program_id FK
    int position
    long template_id FK
  }
  WORKOUT_TEMPLATE {
    long id PK
    string name UK
    bool archived
  }
  TEMPLATE_EXERCISE {
    long id PK
    long template_id FK
    long exercise_id FK
    int position
    int rest_seconds "nullable, null = default"
  }
  TEMPLATE_SET {
    long id PK
    long template_exercise_id FK
    int position
    int reps
    real percent_of_1rm "nullable"
    bool is_warmup
  }
  WORKOUT_SESSION {
    long id PK
    long template_id FK "nullable"
    instant started_at
    instant finished_at "null = in progress"
    date local_date
    string notes
  }
  SESSION_EXERCISE {
    long id PK
    long session_id FK
    long exercise_id FK
    int position
    int rest_seconds "nullable, null = default"
  }
  SET_ENTRY {
    long id PK
    long session_exercise_id FK
    int position
    real weight_kg "nullable"
    int reps
    real rpe "nullable"
    bool is_warmup
    bool is_completed
  }
  BODYWEIGHT_ENTRY {
    long id PK
    date local_date UK
    instant measured_at
    real weight_kg
    string note "nullable"
  }
```

### Rules

- **References are by ID, never by name.** Renaming an exercise or muscle costs nothing and history follows.
- **A session is a copy, not a link.** Its exercises and sets live in `SESSION_EXERCISE` and `SET_ENTRY` and
  point at `EXERCISE`, never at the template or program tables. Editing or deleting a template or program
  never changes history or graphs, and editing a session never changes its template.
- **Templates hold no weights.** A template exercise has a list of sets, and each set has its own reps and
  an optional percentage of the exercise's 1RM, so ramping schemes such as 65, 75, 85% are possible. The 1RM
  is a user-set value on `EXERCISE`, separate from the estimated 1RM in Stats.
- **Templates do not mark warmups.** `TEMPLATE_SET.is_warmup` stays in the schema but is always false; a set
  is marked as warmup in the started workout.
- **Templates are shared, not copied.** A program slot refers to a template, so one template can sit in
  several slots and in several programs, and editing it changes it everywhere. A variant is made with
  Duplicate.
- **A program is a rotation.** It is an ordered list of slots, each holding a template, with no tie to
  weekdays and no rest slots. One program is active at a time.
- **`PROGRAM.next_position` marks the next slot.** The Workout screen offers that slot's template. Finishing
  a workout started from the rotation advances the marker, wrapping to the first slot after the last. Skip
  advances it without a workout; starting a different template or a freestyle workout leaves it where it is.
- **Reordering or removing slots keeps the marker on the same template** where possible, otherwise it moves
  to the slot now at that position.
- **Archive instead of delete.** An exercise, muscle, template or program that history refers to is hidden
  from pickers but kept. Hard delete is only allowed when nothing references the row.
- **`WORKOUT_SESSION.template_id` is nullable**: empty for freestyle sessions, set to null if the template is
  deleted.
- **A session with no `finished_at` is in progress.** Every change is written as it is made, so the app
  being killed mid-workout loses nothing.
- **Only completed sets count.** Planned sets exist as rows with `is_completed` false until they are ticked
  off. Finishing a workout deletes the sets that were never completed; history and all statistics read
  completed sets only.
- **`BODYWEIGHT_ENTRY` stands alone** with no foreign keys, one entry per calendar day; logging again on the
  same day replaces that day's value. It is the table bodyweight exercises will read from when they are
  added.
- **Starter content.** First launch seeds 15 muscles and 37 common exercises from `seed/library.json`, all
  editable and deletable. The file refers to muscles by name; IDs are assigned on insert.
- **RPE is optional per set.** Its field is hidden until the RPE toggle on the exercise card is switched on,
  and starts on when a set already has a value. It is recorded and shown but not used in any calculation yet.
- **Every exercise is compound or isolation.** A new exercise, a seeded one, one created by a CSV import and
  one restored from a backup older than schema 3 get the type from its name (`ExerciseType.guess`: names
  containing curl, raise, extension, fly and similar are isolation); the database migration to version 3 tags
  existing exercises the same way. The type is changed in the exercise detail screen and splits the 1RM list
  and the library list.
- **Only compound exercises use 1RM percentages and rest times.** An isolation exercise in a template is a
  number of sets and one reps value: its template sets have no percentage and its rest is null, enforced in
  `TemplateRepository` (older rows are cleaned when the template is opened). Its weights are logged in the
  workout like any other.

## Starting a workout from a template

Starting a workout instantiates the template: it copies the template's exercises into the new session and
creates every planned set, uncompleted, with its weight filled in.

- **Weight** = the exercise's 1RM × that set's percentage, rounded to the nearest step of the current unit
  (2.5 kg or 5 lb). Each set is calculated on its own.
- **Fallback.** If the exercise has no 1RM or the template set has no percentage, the weight is taken from
  the same set number in the last completed session of that exercise, or its last set if that session had
  fewer; if there is none, it is left empty.
- **Isolation exercises** never get a weight from a percentage, only from the fallback, and their rest is
  null.
- **Reps** come from the template set.
- **Previous performance.** Under each set the active workout shows `Last: weight × reps` (and RPE when
  recorded) from the same set number of the last completed session of that exercise. It is not shown when a
  past session is edited.
- **The instance is fully editable.** Weights, reps and RPE can be changed, sets added, removed or marked as
  warmup, and exercises added, removed, replaced or reordered. None of this touches the template.
- A later change to a 1RM or a template affects workouts started after it, not sessions already started or
  finished.

## Rest timer

Ticking a set as done in the active workout starts a rest countdown, shown in a bar at the bottom of the
workout screen and in a notification. When it ends the phone vibrates and plays a sound, also with the screen
locked or the app killed.

- **Start.** Only when a set of a compound exercise goes from not done to done in the active workout, warmup
  sets included. Isolation exercises have no rest time and never start the timer. Editing a
  past session in History never starts it. Unticking a set leaves the timer running. A new start replaces a
  running timer. The timer can be switched off in Settings.
- **Length** = `SESSION_EXERCISE.rest_seconds`, or the default rest from Settings (2:00) when it is null. The
  session copies the value from `TEMPLATE_EXERCISE.rest_seconds` when a workout starts; added exercises,
  freestyle workouts and CSV imports start with null. Changing it in a workout never changes the template.
  Range 0:00–60:00, entered as `m:ss` or picked from presets.
- **While running.** The bar shows the exercise name, the remaining time as `m:ss` and a progress line, with
  −15 s, +15 s and Skip. An ongoing, silent notification shows the same countdown with a Skip action.
- **End.** An exact alarm (`setExactAndAllowWhileIdle`) posts a high-priority "Rest over" notification that
  vibrates and plays a sound and clears itself after a minute. Starting or skipping a timer removes it too.
- **Finish or Discard** of the workout cancels the timer.
- **Process death.** Only the end time and label are stored, in a small DataStore of their own that is not
  backed up, so a killed app still gets the alarm and the bar resumes from the stored end time on reopening.
- **Notifications.** The permission is asked once, the first time a set is completed with the timer on. If it
  is denied the bar still works, and Settings shows "Notifications are off" with a link to the system settings.

## Derived statistics

Both are computed on read and never stored, so correcting an old set or a muscle mapping corrects every graph.

### Estimated 1RM

- Epley: `e1RM = weight × (1 + reps / 30)`; a single rep counts as the weight itself.
- One point per exercise per session: the highest e1RM among that session's sets.
- Warmup sets and sets above 12 reps are excluded.
- The estimate never overwrites the user-set 1RM. The 1RM list shows the estimate beside each value and
  offers to adopt it.
- The formula sits behind an interface so another one (Brzycki, RPE-based) can be added as a setting.

### Weekly load per muscle group

- Each completed non-warmup set counts towards every muscle its exercise targets: 1.0 for a primary muscle, 0.5 for a
  secondary one. The two weights are constants in the calculator.
- Primary metric: weighted set count per muscle per week. Secondary metric: volume
  (`weight × reps × weight factor`).
- Weeks are grouped by `local_date` and the week start day from settings.
- Muscle mapping changes are retroactive: past weeks are recalculated with the current mapping.

### Weekly figures per exercise

- For one picked exercise, per week: completed non-warmup sets, volume (`weight × reps`) and the heaviest set.
- Weeks follow the same week start day. The chart covers the selected range (3 months by default); a week without
  sets counts as zero sets and volume and has no top weight.

### Bodyweight trend

- The graph shows each logged weight as a point and a 7-day moving average as the line, so daily
  fluctuation does not hide the trend.
- Time range options are the same on every chart, shown below it: 1 month, 3 months, 6 months, 1 year, all.
  The muscle trend chart counts its range back from the selected week.
- Vertical axis options: fit to the data in view, or start from zero.
- The change figure compares the moving average at the start and end of the selected range.

## Units

- Weights, including bodyweight, are stored in kg as decimals. The kg/lb setting affects display and input
  only.
- Values round-trip without drift: 225 lb entered displays as 225 lb.
- Increment buttons step 2.5 kg or 5 lb.

## System bars

- The app draws edge to edge. `AppRoot` pads the navigation host by the system navigation bar on every
  screen without the app's own bottom bar, and by the keyboard, so screens never add those insets themselves.

## Theme

- The highlight color is a user setting, stored in DataStore as an RGB value. Default is blue.
- The Settings screen offers preset swatches, a hex field (`#RRGGBB`) and separate R, G and B number fields
  (0–255). The hex and number fields stay in sync. Invalid input is rejected with an inline error and the
  previous color is kept.
- The color is applied through the Material 3 color scheme (`primary` and its container tones), so buttons,
  selected states, navigation and charts all follow it. No screen hardcodes the accent.
- Text and icons drawn on the highlight color switch between light and dark automatically from its
  luminance, so any chosen color stays readable.
- The app is dark only. There is no light theme and the system setting is ignored.

### Look

- Screens are flat: no filled cards. A block starts with a thin vertical rule on its left, in the highlight
  color when it is the active item and grey otherwise, and list rows are separated by hairlines.
- Weights, reps, set counts, volumes, durations, percentages and list dates are set in monospace so they line
  up; names and labels use the normal font.
- Corners are small (6 dp on buttons, chips, fields and tiles), set once in the theme shapes.
- A screen has at most one filled button; everything else is outlined or text.
- The shared pieces (`MonoText`, `RuleBlock`, `LogRow`, `LogLabel`, `LogChip`, `PrimaryButton`, `QuietButton`,
  `StatTile`, `MiniBar`) are in `ui/common/LogStyle.kt`; screens use these rather than Material cards and
  filter chips.
- Volume is shown in kg below a thousand and in tonnes from there (`Units.formatVolume`).

## Time

- Sessions store the start and finish instants plus the local calendar date at the time of logging, so
  late-night sessions and weekly grouping do not shift with time zone or daylight saving changes.

## Data safety

- **Migrations.** Room schema is versioned and exported to the repository from the first version. Destructive
  fallback is never enabled; every schema change ships with a tested migration.
- **Backup.** Manual export and import of a JSON file through the system file picker. The file carries a
  schema version and includes settings, so older backups remain importable.
- **Android Auto Backup** is enabled as a second copy in the Google account.

### Backup file format

One JSON file named `stracker-backup-YYYY-MM-DD.json`:

```json
{
  "format": "stracker-backup",
  "schemaVersion": 3,
  "exportedAt": "2026-12-12T10:15:00Z",
  "settings": {
    "unit": "KG",
    "highlightColor": "#378ADD",
    "weekStart": "MONDAY",
    "e1rmFormula": "EPLEY",
    "defaultRestSeconds": 120,
    "restTimerEnabled": true
  },
  "muscleGroups": [],
  "exercises": [],
  "exerciseMuscles": [],
  "templates": [],
  "templateExercises": [],
  "templateSets": [],
  "programs": [],
  "programSlots": [],
  "sessions": [],
  "sessionExercises": [],
  "sets": [],
  "bodyweightEntries": []
}
```

- Each array holds the rows of one table, with the same fields and IDs as the database, so references stay
  intact. Archived rows are included.
- Weights are always in kg, instants in UTC ISO 8601, dates as `YYYY-MM-DD`.
- `schemaVersion` equals the Room schema version at export. Import upgrades an older file through the same
  steps as the database migrations and refuses a file newer than the app.
- Import replaces all data after a confirmation; it does not merge. The file is validated in full before
  anything is written, and the replacement runs in one transaction.

### Web app divergence

The web app (`web/`, React with SQLite in the browser) is not on the Android schema. On top of shared schema 3 it
has its own migration 2 (`web/src/db/schema.ts`, `SCHEMA_V2`): block programs (`program.kind`,
`training_max_percent`, `notes`, `program_slot.week` and `label`, `program_week`, `program_max`), program-owned
templates (`workout_template.program_id`, with names unique per program), set prescriptions (`reps_max`, `amrap`,
`rpe_target`, `optional`, `step_offset` on `template_set`, and the same on `set_entry` plus `reps_min`) and
exercise notes. Web backups are format 4 (`CURRENT_BACKUP_SCHEMA` in `web/src/backup/format.ts`) and the web app
imports formats 1 to 4. The Android app reads only up to schema 3, so a web backup does not import into Android.
Bundled block programs live in `seed/programs/*.json` (Candito 6 Week Strength); their format is described in
`.claude/plans/full-programs.md`.

### Workout import from CSV

Workout history can be imported from a CSV file in Settings. Unlike a backup import it merges into the
existing data.

- One row per set, columns found by header name: `date`, `exercise` (required), `workout`, `set`, `weight`,
  `unit`, `reps`, `rpe`, `warmup`, `note`.
- The separator (`;`, `,` or tab) is detected from the header. Decimal comma and decimal point are both
  accepted, and dates as `YYYY-MM-DD` or `D.M.YYYY`, so a file saved from Excel with Finnish settings works.
- Rows group into finished sessions by date and workout name. A row without reps is not a set; its text is
  kept in the session notes, as are the notes of the sets.
- Exercises match by name. Unknown names are shown in a preview where each is created as a new exercise or
  mapped to an existing one. Nothing is written before the preview is confirmed, and the import runs in one
  transaction.
- A session whose date and sets already exist is skipped, so importing a file twice adds nothing.

## Screens

| Screen | Purpose |
|---|---|
| Workout | A strip of the current week with trained days filled; offers the next template in the rotation, with a short list of its exercises and sets, and Skip, a line summarising the last session of that template, a button that opens the list of the other templates, and freestyle; the started workout has every planned set filled in from 1RM percentages and is fully editable, with an elapsed-time clock in the top bar |
| History | Sessions grouped by year, years collapsed until tapped, each row with date, set count and volume; session detail with minutes, sets and volume tiles, edit or delete past sessions |
| Programs – rotation | Ordered list of templates with the next one marked; add, remove, reorder; planned sets per muscle for one full cycle |
| Programs – templates | Template list; template editor with exercises and, per set, reps and percentage of 1RM with the resulting weight shown, the sets folded to a one-line summary until tapped; isolation exercises take only sets and reps; reorder, duplicate |
| Stats – e1RM | Pick an exercise (from the compound or the isolation list) and a range; line graph of best e1RM per session over time |
| Stats – weekly load | Bars per muscle group for a selected week, with trend over weeks; pressing the week title opens a calendar to jump to any past week; an Exercise mode graphs weekly sets or volume for one exercise and lists the recent weeks with their sets and volume |
| Stats – bodyweight | Log the weight for today or a picked day; graph with time range and axis scale options; list of entries, tap one to change its weight or day |
| Library | Exercises, split into compound and isolation, and muscles: create, rename, archive, with archived rows hidden unless Show archived is on; set primary and secondary muscles and the compound or isolation type per exercise |
| Settings | Unit, highlight color, week start day, e1RM formula, rest timer on/off and default rest, backup export and import |
| Settings – 1RM per exercise | Compound / Isolation switch over a searchable exercise list with the 1RM for each, the current estimate beside it, and a button to adopt the estimate; Adopt all and Clear all act on the rows shown |

Bottom navigation: Workout, History, Programs, Stats. Library and Settings open from the top bar.

Mock screens for all of the above are in `docs/mocks.html`.

## Testing

- Unit tests: e1RM calculator, weekly load calculator, weekly figures per exercise, unit conversion, volume
  formatting.
- Instrumented tests: DAO queries and every Room migration.

## Build order

1. Data model, seed data, exercise and muscle library
2. Workout logging and history
3. Workout templates and program rotation
4. e1RM graph, weekly load and bodyweight log
5. Settings, backup export and import
