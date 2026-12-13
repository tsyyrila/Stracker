# Plan: Week picker on the Weekly load tab

**Status:** implemented (option A, without the long press on the arrows)

## Objective

On Stats → Weekly load the week can only be changed one step at a time with the arrows. The log goes back to
2016, so reaching an old week takes hundreds of taps. Pressing the "Week of …" title opens a picker where any
week of any year is reached in a few taps.

Finished means: the behaviour below works on the phone, and `tools\build.ps1 :app:assembleDebug` and
`:app:testDebugUnitTest` succeed. No database or backup change.

## Options

| | Option | For | Against |
|---|---|---|---|
| A | Material 3 calendar dialog (`DatePickerDialog`). Picking any day selects the week it belongs to. | Standard control, swipe between months, tap the month title for a year grid. About 50 lines, no new dependency. | Marks one day, not the whole week. Cannot show which days have workouts. First day of the week follows the phone's locale, not the app's week-start setting. |
| B | Own bottom sheet: a row of year chips, below it the weeks of that year as a list with total sets per week. | Shows at a glance which weeks have training. The whole week is the unit. Follows the app's week-start setting. | Custom screen, a new query for per-week totals of a year, about 200 lines. |
| C | Pressing a bar in the trend chart jumps to that week. | Fast for nearby weeks. | Only reaches the 12 weeks shown. Bars are narrow press targets. |

**Recommendation: A, with the two small additions below.** It solves the stated problem (choose a week or a year
easily) with a control the user already knows. B is worth doing later only if seeing which weeks have data turns
out to matter. C is left out.

## Behaviour (option A)

- **Open.** The "Week of …" title is pressable and shows a small calendar icon. Pressing it opens the calendar
  dialog on the month of the shown week, with the week's first day selected.
- **Pick.** OK jumps to the week containing the picked day, using the app's week-start setting. Cancel changes
  nothing.
- **Year.** Tapping the month and year title in the dialog opens the year grid (standard behaviour). Years offered:
  from the year of the oldest completed session to the current year.
- **No future.** Days after today cannot be picked, and the next-week arrow is disabled on the current week.
- **This week.** A "This week" text button in the dialog jumps back to the current week. *(addition 1)*
- **Arrows stay** for stepping one week. A long press on an arrow steps four weeks. *(addition 2, optional)*

## Code changes

- `ui/stats/StatsViewModels.kt`
  - `fun selectWeek(date: LocalDate)` sets `selectedWeekDate`, clamped to today.
  - `shiftWeek` never moves past the current week.
  - `WeeklyLoadState` gets `isCurrentWeek: Boolean` and `firstYear: Int` (year of the oldest completed session;
    one new query in `StatsDao`/`StatsRepository`: `SELECT MIN(local_date) FROM workout_session WHERE completed`
    in whatever form the existing queries use).
- `ui/stats/StatsScreen.kt`, `WeeklyLoadTab`
  - Title row: `clickable`, calendar icon, opens `DatePickerDialog` with `rememberDatePickerState(
    initialSelectedDateMillis, yearRange = firstYear..currentYear, selectableDates = not after today)`.
  - The picker works in UTC milliseconds: convert with `LocalDate.atStartOfDay(ZoneOffset.UTC)` both ways, never
    with the phone's time zone, or the picked day can shift by one.
  - `confirmButton` = OK, `dismissButton` = a row with "This week" and Cancel.
  - Next arrow `enabled = !state.isCurrentWeek`.
- `domain/load/WeeklyLoad.kt`: nothing. `weekStartOf` already maps a day to its week.
- Tests: a unit test for the clamp and the UTC conversion if they are put in a pure function.
- `ARCHITECTURE.md`: one sentence in the Stats section.

## To check during implementation

- Whether the installed Material 3 version lets the calendar's first weekday be set. If not, the calendar may start
  on a different weekday than the app's weeks; picking still works, because any day maps to its week.
- The year grid with eleven years fits without scrolling on the Pixel.

## Tasks

One task, one developer, after the e1RM period selector is merged (both edit `StatsScreen.kt` and
`StatsViewModels.kt`). Check on the phone: jump from this week to a week in 2016 and back with "This week".
