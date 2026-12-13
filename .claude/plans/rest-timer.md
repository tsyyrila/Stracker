# Plan: Rest timer

**Status:** implemented; instrumented tests written but not run, the end-of-rest flash on the bar left out

## Objective

Ticking a set as done in the active workout starts a rest countdown. The rest length comes from the exercise in
the workout, which is copied from the template exercise, or from a default in Settings when neither sets one. The
countdown is shown in the workout screen and in a notification. When it ends, the phone vibrates and plays a sound,
even with the screen locked or the app killed.

Finished means: the behaviour below works on the phone, the 1→2 migration is tested, a v1 backup still imports, and
`tools\build.ps1 :app:assembleDebug` and `:app:testDebugUnitTest` succeed.

## Behaviour

- **Start.** The timer starts only when a set goes from not done to done in the active workout. Editing a past
  session in History never starts it. Warmup sets start it too.
- **Length.** `session_exercise.rest_seconds ?: settings.defaultRestSeconds`. A new start replaces a running
  timer.
- **Unticking** a set leaves the timer running.
- **While running.** A bar at the bottom of the active workout shows the exercise name, the remaining time as
  `m:ss` and a progress line, with −15 s, +15 s and Skip buttons. An ongoing notification shows the same countdown
  with a Skip action; tapping it opens the app.
- **End.** An alarm fires a high-priority notification that vibrates and plays a sound ("Rest over: Bench press"),
  then the ongoing notification is removed. If the app is in the foreground, the bar flashes and is removed.
- **Finish or Discard** of the workout cancels the timer.
- **Process death.** Only the end time is stored, so a killed app still gets the alarm, and on reopening the bar
  resumes from the stored end time, or stays hidden if that time has passed.

## Data changes (schema version 2)

| Table | Column | Meaning |
|---|---|---|
| `template_exercise` | `rest_seconds INTEGER NULL` | Rest after each set of this exercise; null = use the default |
| `session_exercise` | `rest_seconds INTEGER NULL` | Copied from the template when a workout starts; editable in the workout |

- Storing the rest on the session follows the "a session is a copy" rule: editing a template never changes a
  running workout, and the rest can be changed during the workout without touching the template.
- Migration: Room `AutoMigration(from = 1, to = 2)` (two added nullable columns, no spec needed).
  `exportSchema` writes `schemas/.../2.json`.
- Entity fields: `@ColumnInfo(name = "rest_seconds") val restSeconds: Int? = null`. The `= null` default is
  required so v1 backups, which lack the field, still decode.
- Settings (DataStore): `defaultRestSeconds: Int = 120` and `restTimerEnabled: Boolean = true`. Add both to
  `BackupSettings` with defaults so v1 backup files still parse.
- Timer state: `rest_timer_end_epoch_ms` and `rest_timer_label` in a separate small DataStore (not in
  `Settings`, and not backed up).
- `BackupManager.upgrade`: v1→v2 needs no transformation because of the defaults. Write it as an explicit
  no-op step so the version chain stays complete.

## Code changes

### Data

- `TemplateExerciseEntity`, `SessionExerciseEntity`: new field. `StrackerDatabase`: version 2 with
  `autoMigrations`.
- `TemplateRepository.setRestSeconds(templateExerciseId, seconds?)`. Check that `duplicate()` copies the field.
  `replaceExercise` keeps the rest.
- `SessionRepository.startFromTemplate`: copy `te.templateExercise.restSeconds` into the session exercise.
  `addExercise`, freestyle workouts and CSV import leave it null. Add `setRestSeconds(sessionExerciseId, seconds?)`.
- `SettingsRepository`: `setDefaultRestSeconds`, `setRestTimerEnabled`; extend `replaceAll`.

### Domain (`domain/rest/`, pure Kotlin)

- `RestDuration`: parsing `m:ss` or plain seconds, formatting `m:ss`, a 0–3600 s range, and the presets
  0:30, 1:00, 1:30, 2:00, 3:00, 5:00.
- `RestTimerState(endEpochMs, label)` with `remaining(nowMs)`, `adjust(deltaSec)` (never below now) and
  `isFinished(nowMs)`.
- Unit tests for both.

### Timer service (`timer/`)

- `RestTimer` (`@Singleton`): exposes `state: StateFlow<RestTimerState?>` read from the timer DataStore, plus
  `start(seconds, label)`, `adjust(delta)`, `skip()` and `cancel()`. Each call updates the store, the alarm
  and the notification together.
- Alarm: `AlarmManager.setExactAndAllowWhileIdle(RTC_WAKEUP, end, pendingIntent)` to a `RestAlarmReceiver`.
  Exact alarms on API 33+: declare `USE_EXACT_ALARM` (granted at install, acceptable because the app is not
  on Play). If `canScheduleExactAlarms()` is false, fall back to `setAndAllowWhileIdle`.
- `RestAlarmReceiver`: posts the end notification, clears the timer store, and cancels the ongoing
  notification.
- `RestNotifications`: two channels, `rest_running` (low importance, silent) and `rest_done` (high importance,
  vibration and sound). The running notification uses `setUsesChronometer(true)`,
  `setChronometerCountDown(true)` and `setWhen(end)`, so the system draws the countdown without a foreground
  service. Skip action goes to a `RestActionReceiver`.
- Manifest: `POST_NOTIFICATIONS`, `USE_EXACT_ALARM`, `VIBRATE`, and both receivers (`exported=false`).
- `POST_NOTIFICATIONS` runtime request: on the first set completion when the timer is enabled. If it is
  denied, the in-app bar still works; Settings then shows "Notifications are off" with a link to the app's
  system settings.

### UI

- `SessionEditViewModel`: add `open fun onSetCompleted(exercise: SessionExerciseWithSets, set: SetEntryEntity) {}`.
  The checkbox calls it when the set goes from not done to done. `WorkoutViewModel` overrides it to start
  `RestTimer`; the History editor inherits the empty default.
- `WorkoutViewModel`: expose `restTimer.state`; cancel the timer in `finish` and `discard`.
- `RestTimerBar` (new, `ui/workout/`): bottom bar in `ActiveScreen`, ticking once a second with
  `LaunchedEffect` while visible.
- Session `ExerciseCard`: a small "Rest 2:00" text under the exercise name (italic when it is the default),
  plus a "Rest time" menu item that opens the picker.
- Template `ExerciseCard`: the same "Rest" line under the 1RM line, opening the picker.
- `RestPickerDialog` (in `ui/common/`): preset chips, an `m:ss` field and a "Use default (2:00)" option, which
  stores null.
- Settings screen: a "Rest timer" section with an on/off switch and the default rest, using the same picker.

### Documentation

- `ARCHITECTURE.md`: remove the rest timer from "Left out"; add the column to the ER diagram and a
  "Rest timer" section with the rules above; bump the backup `schemaVersion` example to 2 and add the two
  settings.

## Tests

- Unit: `RestDuration`, `RestTimerState`.
- Instrumented: migration 1→2 with `MigrationTestHelper` (v1 rows keep their data, the new columns are null);
  starting from a template copies `rest_seconds`; duplicating a template keeps it.
- Backup: decoding a v1 JSON fixture without the new fields succeeds.
- Manual on the phone: tick a set → bar and notification; lock the screen → alarm vibrates on time; kill the
  app mid-rest → alarm still fires and the bar resumes; −15/+15/Skip; Finish cancels; History edits never start
  the timer; notifications denied → bar only.

## Order of work

1. Schema, entities, migration, repositories, backup and settings (compile and test the migration).
2. Domain and unit tests.
3. `RestTimer`, alarm, notifications, manifest.
4. Workout bar, set-completion hook, rest pickers in the template, workout and settings screens.
5. `ARCHITECTURE.md`, then a full build and a check on the phone.

Steps 2 and 3 do not depend on step 1 apart from the settings fields, so the domain step can run alongside it.

## Out of scope

- Different rest times per set or for warmup sets
- Rest timer for supersets (not yet in the app)
- Android 16 Live Update / progress-style notification, Wear OS, home-screen widget
- Logging how long the user actually rested
