<img src="docs/logo/logo.svg" alt="Stracker logo: a pixel-art flying squirrel benching three plates" width="128">

# Stracker

A personal strength training log covering program design, workout logging, history, estimated 1RM trends, weekly
load per muscle group and a bodyweight log. It is built for a single user, runs fully offline, and needs no server
or account.

Stracker has two clients built on the same data model:

| Folder | Client | Stack |
|---|---|---|
| `android/` | Android app | Kotlin, Jetpack Compose, Material 3, Room, Hilt, Vico |
| `web/` | Installable offline web app (PWA) for iPhone and Android | React 19, Vite, TypeScript, CSS Modules, SQLite WASM in a Web Worker |

The web app is the more complete client. Block programs, the program library and the extended set prescriptions
(rep ranges, max-rep sets, RPE targets, optional sets) exist only there; the rest timer exists only on Android. An
Android backup imports into the web app. A web backup does not import into the Android app, see [Data](#data).

The full specification is in [ARCHITECTURE.md](ARCHITECTURE.md). It covers the data model, rules, statistics,
backup format and screens.

## Features

The screenshots are from the web app on a phone-sized screen, with fictional demo data. Features marked (web) or
(Android) exist in that client only.

### Log workouts

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/workout.png" alt="Workout screen with the week strip and the next template in the rotation"></td>
    <td width="33%"><img src="docs/screenshots/active-workout.png" alt="Active workout with planned sets, warmups, RPE and the previous session's sets"></td>
    <td width="33%"><img src="docs/screenshots/history.png" alt="History list grouped by year"></td>
  </tr>
</table>

- **Next workout at a glance.** The Workout screen shows the current week with trained days filled in, and the
  next template in the program rotation with its exercises and sets. Start it, skip it, pick another template or
  train freestyle. Tap a trained day in the week strip to open that day's workout (web).
- **Weights filled in for you.** A started workout has every planned set ready, with weights taken from each
  exercise's 1RM and the set's percentage, rounded to 2.5 kg or 5 lb. Under each set, `Last:` shows what you
  lifted in the same set last time. The set's prescription (rep range, max reps, target RPE, optional) and the
  exercise's notes are shown with it (web).
- **Fully editable.** Change weights and reps, mark warmups, record RPE, and add, remove, replace or reorder
  sets and exercises. Every change is saved as it is made, so closing the app mid-workout loses nothing. An
  elapsed-time clock runs in the top bar.
- **Rest timer** (Android). Ticking off a set of a compound exercise starts a rest countdown with a
  notification, a sound and vibration, also with the screen locked.
- **History.** Past sessions grouped by year, with sets and volume per session. Open one to see its minutes,
  sets and volume, or to edit or delete it. In the web app a session opens as a compact read-only list of the sets
  done, and the pencil in the top bar switches to editing, where delete is.

### Plan programs

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/program.png" alt="Program rotation with the next workout marked and planned sets per muscle"></td>
    <td width="33%"><img src="docs/screenshots/template.png" alt="Template editor with sets and percentages of 1RM"></td>
    <td width="33%"><img src="docs/screenshots/one-rm.png" alt="1RM per exercise with the current estimate and an Adopt button"></td>
  </tr>
</table>

- **Programs are rotations.** A program is an ordered list of workouts stepped through one session at a time,
  with no tie to weekdays. Reorder, add or remove workouts, tap one to make it next, and see the planned sets per
  muscle for one full cycle.
- **Templates with percentage-based sets.** Each set of a compound exercise has its own reps and percentage of
  1RM, so ramping schemes such as 70, 77.5, 80% work, and the resulting weight is shown. Isolation exercises take
  just sets and reps. Templates can be duplicated to make variants.
- **Set prescriptions** (web). A template set can also carry a rep range (4–6), a max-reps flag, a target RPE,
  an optional flag and a plate-step offset (the percentage's weight, then one plate step up or down). An exercise
  in a template can carry notes. Starting a workout copies all of it, so editing the template later never changes
  history.
- **Block programs** (web). A block is laid out in weeks and days, shows "Week 3 · Day 2" on the Workout screen,
  and is complete after its last day. It owns its day templates, which stay out of the shared template list. Its
  weights come from its own maxes, taken from the 1RMs when the block starts and editable at any time, a
  training-max percentage and each set's percentage. Copy a week, raise or lower one lift's percentages for a
  week in one step, and see the planned sets per muscle for any week.
- **Program library** (web). Add a complete program from the bundled library; the first one is Candito 6 Week
  Strength. The result is an ordinary block, so every set stays editable.
- **1RM per exercise.** Set the 1RM that template percentages use. Each exercise shows the current estimate from
  your training beside it, ready to adopt one at a time or all at once.

### Track progress

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/e1rm.png" alt="Estimated 1RM graph for the squat over a year"></td>
    <td width="33%"><img src="docs/screenshots/weekly-load.png" alt="Weekly load as weighted sets and volume per muscle group"></td>
    <td width="33%"><img src="docs/screenshots/bodyweight.png" alt="Bodyweight log with a 7-day moving average"></td>
  </tr>
</table>

- **Estimated 1RM.** A graph of the best estimated 1RM per session for any exercise (Epley formula), with the
  sessions behind it listed below. Warmups and sets above 12 reps are left out.
- **Weekly load.** Weighted sets and volume per muscle group for any week: a set counts fully for its primary
  muscles and half for secondary ones. Step through weeks or jump to one from a calendar. Exercise mode graphs
  weekly sets, volume and the heaviest set for one exercise.
- **Bodyweight.** Log today's weight or any past day's. The graph shows each entry and a 7-day moving average,
  with the change over the selected range.
- Every chart offers the same ranges (1 month, 3 months, 6 months, 1 year, all). Statistics are computed from
  the logged sets on the fly, so correcting an old set or a muscle mapping corrects every graph.

### Make it yours

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/exercise.png" alt="Exercise detail with type and primary and secondary muscles"></td>
    <td width="33%"><img src="docs/screenshots/settings.png" alt="Settings with unit, week start, formula and highlight color"></td>
    <td width="33%"></td>
  </tr>
</table>

- **Exercise and muscle library.** Starts with 15 muscles and 37 common exercises. Create, rename and archive
  your own, set each exercise as compound or isolation, and tap muscles to mark them primary or secondary.
- **Settings.** kg or lb, the first day of the week, and a highlight color from presets or any hex or RGB value;
  buttons, charts and selected states all follow it.
- **Your data stays yours.** Everything is stored on the device, with no account or server. Export a JSON backup
  and import it into either client, or merge years of history from a CSV file.

## Repository layout

```
android/                Android app: Gradle project with one module (app/)
  app/schemas/          Room schemas
  tools/build.ps1       Gradle wrapper script with trimmed output
web/                    PWA
seed/library.json       Starter muscles and exercises, used by both clients
seed/programs/          Program library files, used by the web app
docs/logo/              Logo
docs/mocks.html         Mock screens
docs/screenshots/       Screenshots used in this README
ARCHITECTURE.md         Specification for both clients
.claude/plans/          Implementation plans
```

## Android app

You need Android Studio (its bundled JBR is used as the JDK) and Android SDK 37. Android Studio writes the SDK path
to `android/local.properties`.

Open `android/` in Android Studio, or run the following from `android/`:

```powershell
tools\build.ps1                               # compile check (:app:compileDebugKotlin)
tools\build.ps1 :app:assembleDebug            # build the debug APK
tools\build.ps1 :app:installDebug             # install on a phone over USB
tools\build.ps1 :app:testDebugUnitTest        # unit tests
tools\build.ps1 :app:connectedDebugAndroidTest  # DAO and migration tests, needs a device
```

The app is distributed as a debug build installed with `adb`. It signs with the auto-generated debug key, so back
up `~/.android/debug.keystore`. If the key changes, Android forces an uninstall, and the uninstall wipes the app's
data.

## Web app

Run the following from `web/`:

```powershell
npm install
npm run dev       # dev server on http://localhost:5173
npm run typecheck # tsc
npm run lint      # eslint
npm test          # vitest
npm run build     # production build to dist/
npm run preview   # serve the build
```

The web app is hosted on GitHub Pages at https://tsyyrila.github.io/Stracker/ and redeploys on every push to `main` that touches `web/` or `seed/` (`.github/workflows/pages.yml`). To install it, open the link in Safari on iPhone and choose Share → Add to Home Screen, or in Chrome on Android choose Install app.

## Data

- **Backup:** Settings exports and imports one JSON file (`stracker-backup-YYYY-MM-DD.json`). An import replaces
  all data. The web app writes backup schema 4 and reads schemas 1 to 4. The Android app reads up to schema 3,
  so it refuses a web backup as coming from a newer app version.
- **CSV import:** Settings merges workout history from a CSV file with one row per set. Importing the same file
  twice adds nothing.
