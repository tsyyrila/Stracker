<img src="docs/logo/banner.svg" alt="Stracker banner: a pixel-art flying squirrel benching three plates beside the Stracker wordmark" width="100%">

A personal strength training log covering program design, workout logging, history, estimated 1RM trends, weekly
load per muscle group and a bodyweight log. It is built for a single user, runs fully offline, and needs no server
or account.

Stracker is an installable offline web app (PWA) for iPhone and Android: React 19, Vite, TypeScript, CSS Modules and
SQLite WASM in a Web Worker, hosted on GitHub Pages.

The full specification is in [ARCHITECTURE.md](ARCHITECTURE.md). It covers the data model, rules, statistics,
backup format and screens.

## Features

The screenshots are from a phone-sized screen, with fictional demo data.

### Log workouts

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/workout.png" alt="Workout screen with the week strip and the next workout in the training cycle, its exercises in a rounded panel"></td>
    <td width="33%"><img src="docs/screenshots/active-workout.png" alt="Active workout with planned sets, warmups, RPE and the previous session's sets"></td>
    <td width="33%"><img src="docs/screenshots/history.png" alt="History list grouped by year"></td>
  </tr>
</table>

- **Next workout at a glance.** The Workout screen shows the current week with trained days filled in, and the
  next workout of the active program with its exercises and sets in a rounded panel. Start it, skip it, choose
  another workout or train freestyle. Tap a trained day in the week strip to open that day's workout. When a
  block program ends, the screen offers Update 1RMs, which adopts the estimates from the block's results, and
  Restart, with new maxes from the current 1RMs or with the old ones.
- **Weights filled in for you.** A started workout has every planned set ready, with weights taken from each
  exercise's 1RM and the set's percentage, rounded to 2.5 kg. Under each set, `Last:` shows what you
  lifted in the same set last time. The set's prescription (rep range, max reps, target RPE, optional) and the
  exercise's notes are shown with it.
- **Fully editable.** Change weights and reps, mark warmups, record RPE, and add, remove, replace or reorder
  sets and exercises. Every change is saved as it is made, so closing the app mid-workout loses nothing. An
  elapsed-time clock runs in the top bar.
- **History.** Past sessions grouped by year, with sets and volume per session and the program a workout was part of. Open one to see its minutes,
  sets and volume, or to edit or delete it. A session opens as a compact read-only list of the sets done, and the pencil
  in the top bar switches to editing, where delete is.

### Plan programs

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/program.png" alt="Training cycle with the next workout marked and planned sets per muscle"></td>
    <td width="33%"><img src="docs/screenshots/template.png" alt="Workout editor with sets and percentages of 1RM"></td>
    <td width="33%"><img src="docs/screenshots/one-rm.png" alt="1RM per exercise with the current estimate and an Adopt button"></td>
  </tr>
  <tr>
    <td width="33%"><img src="docs/screenshots/default-programs.png" alt="Programs screen with the Default programs section expanded"></td>
    <td width="33%"><img src="docs/screenshots/block-program.png" alt="Candito 6 Week Strength block program with maxes, training max and weeks"></td>
    <td width="33%"></td>
  </tr>
</table>

- **Training cycles.** A training cycle is an ordered list of workouts stepped through one session at a time, with no
  tie to weekdays. Reorder, add or remove workouts, tap one to make it next, and see the planned sets per muscle
  for one full cycle. The Programs screen has two tabs, Training cycle and Workouts; a saved workout plan is called a
  workout.
- **Workouts with percentage-based sets.** Each set of a compound exercise has its own reps and percentage of
  1RM, so ramping schemes such as 70, 77.5, 80% work, and the resulting weight is shown. Isolation and bodyweight
  exercises take just sets and reps; a bodyweight exercise is logged as BW or with the kilograms added. Workouts can be duplicated to make variants.
- **Set prescriptions.** A set can also carry a rep range (4–6), a max-reps flag, a target RPE, an optional flag
  and a plate-step offset (the percentage's weight, then one plate step up or down). An exercise in a workout can
  carry notes. Starting a workout copies all of it, so editing the workout later never changes history.
- **Block programs.** A block is laid out in weeks and days, shows "Week 3 · Day 2" on the Workout screen,
  and is complete after its last day. It owns its day workouts, which stay out of the shared workout list. Its
  weights come from its own maxes, taken from the 1RMs when the block starts and editable at any time, a
  training-max percentage and each set's percentage. Copy a week, raise or lower one lift's percentages for a
  week in one step, and see the planned sets per muscle for any week.
- **Program and workout templates.** Your own programs and workouts are listed first; below them two collapsed
  template sections list what ships with the app: the programs Candito 6 Week Strength and PPLUL (blocks) and
  StrongLifts 5×5 (a training cycle), and six workouts (Full body A and B, Lower body, Pull, Push, Upper body). Tap one
  to add your own editable copy; the template itself never changes. They are not stored in your data, so a backup
  import cannot remove them.
- **1RM per exercise.** Set the 1RM that workout percentages use. Each exercise shows the current estimate from
  your training beside it, ready to adopt one at a time or all at once.

### Track progress

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/big-three.png" alt="Pie of the squat, bench press and deadlift estimated 1RMs with their total"></td>
    <td width="33%"><img src="docs/screenshots/e1rm.png" alt="Estimated 1RM graph for the squat over a year"></td>
    <td width="33%"><img src="docs/screenshots/weekly-load.png" alt="Weekly load as weighted sets and volume per muscle group"></td>
  </tr>
  <tr>
    <td width="33%"><img src="docs/screenshots/bodyweight.png" alt="Bodyweight log with a 7-day moving average"></td>
    <td width="33%"></td>
    <td width="33%"></td>
  </tr>
</table>

- **Estimated 1RM.** Until an exercise is picked, the e1RM tab shows squat, bench press and deadlift as a pie
  with their total. Pick an exercise for a graph of its best estimated 1RM per session (Epley formula), with the
  sessions behind it listed below. Warmups and sets above 12 reps are left out.
- **Weekly load.** Weighted sets and volume for any week, first for Chest, Back, Legs and Arms, then per muscle
  in a tapped group or all muscles: a set counts fully for its primary muscles and half for secondary ones. Volume
  is always in tonnes. Step through weeks or jump to one from a calendar. Exercise mode graphs
  weekly sets, volume and the heaviest set for one exercise.
- **Bodyweight.** Log today's weight or any past day's. The graph shows each entry and a 7-day moving average,
  with the change over the selected range.
- **Achievements.** Five weights on each of squat, bench press, deadlift, overhead press and incline bench press
  (25 in all), shown as pixel-art tiles with the right plates on the bar and edged bronze, silver, gold, titanium and
  purple. Each is worth XP toward the level, more for the lifts and weights that take longer to reach, and finishing
  a workout that unlocks one shows a card.
- **Levels unlock rewards.** Every few levels up to 100 opens a title, an outfit for the squirrel, a metal finish, a theme,
  a bonus view or an advanced default program, and from level 12 three weekly quests earn bonus XP. The Workout tab
  names the next reward, and the level road lists them all. Streak freezes protect a streak from a missed week, and
  lifetime milestones for workouts, sets and tonnage unlock for everyone.
- **Sick days.** Tap any day without a workout on the Workout tab, past or future, to mark it as a sick day. Each sick day counts as one
  training day toward the week's four, so a week made up with them keeps the streak, but only a week of real
  training lengthens it. The Workout tab also shows what the last workout earned: the XP gained and the total before
  and after.
- Every chart offers the same ranges (1 month, 3 months, 6 months, 1 year, all). Statistics are computed from
  the logged sets on the fly, so correcting an old set or a muscle mapping corrects every graph.

### Make it yours

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/exercise.png" alt="Exercise detail with type and primary and secondary muscles"></td>
    <td width="33%"><img src="docs/screenshots/settings.png" alt="Settings with highlight color, backup and import"></td>
    <td width="33%"></td>
  </tr>
</table>

- **Exercise and muscle library.** Starts with 15 muscles and 37 common exercises. Create, rename and archive
  your own, set each exercise as compound, isolation or bodyweight, and tap muscles to mark them primary or secondary.
- **Settings.** A highlight color from presets or any hex or RGB value;
  buttons, charts and selected states all follow it.
- **Your data stays yours.** Everything is stored on the device, with no account or server. Export a JSON backup
  and import it again, or merge years of history from a CSV file.

## Repository layout

```
web/                    The web app (src/, test/)
seed/library.json       Starter muscles and exercises
seed/programs/          Default program files
seed/workouts/          Default workout files
.github/workflows/      GitHub Pages deployment
docs/logo/              Logo
docs/mocks.html         Mock screens
docs/screenshots/       Screenshots used in this README
ARCHITECTURE.md         Architecture and specification of the app
.claude/plans/          Implementation plans
```

## Development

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
  all data. Backups exported by the old Android app (formats 1 to 3) still import.
- **CSV import:** Settings merges workout history from a CSV file with one row per set. Importing the same file
  twice adds nothing.
