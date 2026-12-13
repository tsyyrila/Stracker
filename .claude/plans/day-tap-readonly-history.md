# Plan: Tap a week day to see its workout, read-only history detail

**Status:** implemented (option A)

## Objective

1. On the Workout tab the week strip only shows *that* a day was trained. Pressing a trained day shows what the
   workout was.
2. Opening a workout in History shows the full editor (number fields, tick buttons, menus, Add set, Add exercise).
   It is long and easy to change by accident. The workout opens as a compact read-only view; editing is switched on
   with a button.

Finished means: the behaviour below works in the web app, `npm run build` and the tests pass. No database or
backup change.

## Options: what a day press opens

| | Option | For | Against |
|---|---|---|---|
| A | Navigate to `/history/:id`, the same screen History opens. | No new UI. The read-only view from part 2 is exactly the summary wanted. Edit and delete are one tap away. | Leaves the Workout tab; Back returns. |
| B | Bottom sheet on the Workout tab with the read-only view. | Stays on the tab. | The same content on two surfaces, a long workout scrolls inside a sheet, and editing still needs a link to the History screen. |

**Recommendation: A.** Part 2 makes the History screen concise enough to be the answer to "what did I do on
Tuesday".

## Behaviour

### Week strip (`WorkoutHome`)

- A trained day is a button; an untrained day stays a plain square and does nothing.
- One workout that day: opens it. Several: opens an `ActionSheet` titled with the date ("Tue 8 Dec"), one row per
  workout ("Upper A · 17:32"), picking one opens it.
- Back from the workout returns to the Workout tab, not to the History list.

### Workout detail (`SessionDetail`)

- **Read-only by default.** Summary tiles as now. Below them, per exercise: name, the exercise notes if any, then
  one mono line per set: `1  100 kg × 5`, with `· RPE 8` when logged and `W` instead of the number for warmups.
  Sets not ticked done are left out; an exercise with no done sets shows "No sets done". Session notes as plain
  text at the end, left out when empty. No "Last:" lines, no prescription labels.
- **Edit toggle.** A pencil in the top bar switches to the current `SessionEditor`; the pencil becomes a check
  ("Done") that switches back. The mode is not remembered: every open starts read-only.
- **Delete** moves into edit mode (trash shown beside the check), so the read-only bar has one action.

## Code changes

- `repo/sessions.ts`
  - `WeekDay` gets `sessions: { id: number; title: string; startedAt: number }[]` (finished sessions of the day,
    oldest first; title = template name or "Freestyle"). `trained` stays, derived from it. `getWeek` selects the
    rows instead of `DISTINCT local_date` and adds `workout_template` for the name. No new API method, so
    `db/client.ts` is not touched.
- `ui/workout/WorkoutHome.tsx` + `.module.css`
  - Trained days render as `<button>`; `.day` gets the button reset. State for the day whose chooser is open.
  - `useLiveQuery` for the week also listens to `workout_template` (the title).
- `ui/history/SessionView.tsx` + `.module.css` (new): the read-only list, props `detail`, `unit`.
- `ui/workout/format.ts`: `formatPrevious` already gives "100 kg × 5 · RPE 8"; rename to `formatSet` and use it
  for both the "Last:" line and the read-only rows.
- `ui/history/SessionDetail.tsx`
  - `const [editing, setEditing] = useState(false)`; renders `SessionView` or `SessionEditor`.
  - Top bar actions: read-only = pencil; editing = trash + check. Leaving edit mode calls `commitFocused()` first
    so a value still in a focused field is written.
  - `onBack`: keep `back('/history')` if `back` pops browser history when there is an entry (to check); otherwise
    pass the origin.
- Icons: `pencil` and `check` in `common/Icon.tsx` if missing.
- Tests: `getWeek` returns the day's sessions in order and ignores unfinished ones, in the existing sessions repo
  tests if there are any.

## To check during implementation

- `back()` in `router`: returns to the Workout tab when the workout was opened from the week strip.
- A day with a CSV-imported workout (start = finish): the chooser row shows the title without a time.
- Long exercise names next to the set lines on a narrow phone.

## Tasks

One task, one developer. Does not overlap the program refactor in progress (that touches `ui/program/*`,
`repo/programs.ts`, `db/client.ts`); the only shared file to avoid is `db/client.ts`.
