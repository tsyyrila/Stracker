# Plan: Style B – training log look

**Status:** done · **Profile:** full (all workers on `opus`, by user request)

## Objective

Restyle every screen to the "training log" look the user approved from mocks: flat sections instead of filled
cards, a thin accent rule on the left of the main block, hairline dividers between rows, numbers in monospace,
squarer shapes, accent used sparingly. Behaviour stays as it is, plus five small additions listed under the
tasks. Finished = debug build compiles, unit tests pass, every view checked on the Pixel.

## Approach

One wave of six tasks with disjoint files. F builds the shared pieces; the other five code against the
contract below without waiting for F. Workers do not run Gradle; the architect builds after the wave.

## Task graph

| ID | Task | Role | Model | Wave | Writes | Status |
|----|------|------|-------|------|--------|--------|
| F | Foundation | developer | opus | 1 | `ui/common/theme/Theme.kt`, new `ui/common/LogStyle.kt`, `ui/common/Components.kt`, `ui/common/RestPickerDialog.kt`, `domain/units/Units.kt`, new `app/src/test/java/com/stracker/app/domain/VolumeFormatTest.kt` | done |
| W | Workout | senior-developer | opus | 1 | `ui/workout/*`, `data/repo/SessionRepository.kt`, `data/db/dao/SessionDao.kt` | done |
| H | History | developer | opus | 1 | `ui/history/*` | done |
| P | Programs | developer | opus | 1 | `ui/program/*` | done |
| S | Stats | developer | opus | 1 | `ui/stats/*` | done |
| L | Library and settings | developer | opus | 1 | `ui/library/*`, `ui/settings/*` | done |

Paths are under `app/src/main/java/com/stracker/app/` unless they start with `app/`.

## Rules for every task

- Read `ARCHITECTURE.md` and the files in your Writes first. Kotlin, Compose Material 3.
- Write only the files in your Writes. If something is needed elsewhere, report it instead.
- **Restyle, do not remove.** Every control, dialog, menu item and behaviour that exists today still exists
  and works the same afterwards, unless your task says otherwise. No Room schema change.
- Do not run Gradle, do not commit, do not edit `ARCHITECTURE.md`. Check imports and signatures by reading.
- No hardcoded colours: everything from `MaterialTheme.colorScheme`. The app is dark only and the accent
  (`primary`) is a user setting.
- System bar and keyboard insets are handled in `AppRoot`; screens add none.
- Comments only where the why is not obvious. Any authorship field carries `T. Syyrilä`, never an AI name.
- Report in ten lines or fewer: what changed, anything not done, anything the architect must check.

## The look

- **Flat.** No filled `Card` for content blocks. A block is a header plus rows on the page background.
- **Rule.** The main block of a screen, and each exercise block, starts with a `RuleBlock`: a 3 dp vertical
  rule on the left, `primary` when it is the active or first-class item, `outlineVariant` otherwise.
- **Rows.** List rows are `LogRow`s: 16 dp horizontal padding, about 6–8 dp vertical, a hairline
  (`outlineVariant`, 0.5 dp) under each row. No `ListItem` with large paddings, no `HorizontalDivider` clutter.
- **Mono numbers.** Weights, reps, set counts, volumes, durations, dates in lists and percentages use
  `MonoText`. Names and labels stay in the normal font.
- **Labels.** Section labels are `LogLabel`: small, `onSurfaceVariant`, not the accent colour.
- **Shapes.** 6 dp corners on buttons, chips, fields and tiles (set once in the theme by F).
- **Chips.** Selection chips are `LogChip`s in a `LogChipRow`, never `FilterChip` directly.
- **Buttons.** One `PrimaryButton` per screen at most (Start workout, Log). Everything else is `QuietButton`
  or a text button.
- **Accent** is for: the rule, key figures, the selected chip, a ticked set, the selected tab, chart lines.
- **Volume** is shown with `Units.formatVolume`, which switches to tonnes above 1000 kg.

## Contract (F implements, everyone else uses)

All in package `com.stracker.app.ui.common`, file `LogStyle.kt`, except the last one.

```kotlin
@Composable fun MonoText(
    text: String, modifier: Modifier = Modifier, color: Color = Color.Unspecified,
    style: TextStyle = MaterialTheme.typography.bodyMedium, fontWeight: FontWeight? = null,
)
/** Content with a 3 dp rule on its left; primary when [active], outlineVariant otherwise. Adds 16 dp start padding outside the rule. */
@Composable fun RuleBlock(modifier: Modifier = Modifier, active: Boolean = true, content: @Composable ColumnScope.() -> Unit)
/** One list row: 16 dp horizontal padding, hairline below when [divider], clickable when [onClick] is set. */
@Composable fun LogRow(
    modifier: Modifier = Modifier, divider: Boolean = true, onClick: (() -> Unit)? = null,
    content: @Composable RowScope.() -> Unit,
)
@Composable fun LogLabel(text: String, modifier: Modifier = Modifier)
@Composable fun LogChip(text: String, selected: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier)
/** Horizontally scrolling row of chips with 16 dp side padding and 6 dp gaps. */
@Composable fun LogChipRow(modifier: Modifier = Modifier, content: @Composable RowScope.() -> Unit)
@Composable fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true)
@Composable fun QuietButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true)
/** Outlined tile: [value] in mono accent above a small [label]. */
@Composable fun StatTile(value: String, label: String, modifier: Modifier = Modifier)
/** 4 dp bar filled to [fraction] (0..1) with primary on a surfaceVariant track. */
@Composable fun MiniBar(fraction: Float, modifier: Modifier = Modifier)

// domain/units/Units.kt, inside object Units
/** "850 kg" below a thousand, "9.8 t" from 1000 kg; in pounds "1850 lb" and "21.6k lb". One decimal. */
fun formatVolume(kg: Double, unit: WeightUnit): String
```

`SectionHeader(text, modifier)` in `Components.kt` stays and is restyled to look like `LogLabel` with its
current paddings, so untouched call sites change with it. `StrackerTopBar`, `PickerDialog`, `ConfirmDialog`,
`TextInputDialog`, `DecimalField`, `IntField`, `StepperField`, `EmptyState`, `RootActions` keep their
signatures.

## Tasks

### F — Foundation

1. `Theme.kt`: pass `shapes` to `MaterialTheme` with extraSmall 4 dp, small 6 dp, medium 6 dp, large 8 dp,
   extraLarge 10 dp, so Material buttons, chips, fields, cards, menus and dialogs get squarer everywhere.
   Colours stay as they are.
2. `LogStyle.kt`: implement the contract exactly. `MonoText` uses `FontFamily.Monospace`.
   `LogChip` selected = `primary` fill with `onPrimary` text, unselected = hairline outline.
   `PrimaryButton` and `QuietButton` have 6 dp corners and a comfortable touch height (48 dp min).
3. `Components.kt`: restyle `SectionHeader` and `EmptyState` to the look; `StepperField`, `DecimalField` and
   `IntField` keep their behaviour exactly (the cursor-handling logic in `DecimalField` must not change) but
   may get tighter shapes. `PickerDialog` rows become hairline-divided rows.
4. `Units.formatVolume` as in the contract, and `VolumeFormatTest` covering 0, 850, 1000, 9840 kg and both
   units.

### W — Workout

Front page (idle), top to bottom:
1. Top bar as now.
2. **New:** week strip: seven small squares, one per day of the current week starting on the week start day
   from settings, each with the weekday initial. A day with a finished workout is filled `primary`; today is
   outlined in `primary` when it has none; other days are `surfaceVariant`.
3. `RuleBlock` with `LogLabel` "Next · <program> <position>/<slots>" and the template name as the title.
4. The exercise preview that exists now, as `LogRow`s: name left, summary right in `MonoText`.
5. `PrimaryButton` "Start workout" filling the width with "Skip" as a `QuietButton` beside it.
6. **New:** one muted mono line "Last <template> · <date> · <duration> · <volume>" from the last finished
   session started from that template; omitted when there is none; duration omitted under one minute.
7. "Choose a template" and "Freestyle" as two `QuietButton`s side by side (this replaces the two section
   headers and full-width buttons; the picker dialog stays).

Active workout:
- Title is the template name; **new:** an elapsed-time clock in mono beside it, counted from `started_at`,
  ticking each second. Discard and Finish stay as they are.
- Each exercise is a `RuleBlock` (primary for compound, outlineVariant for isolation) with the name, the RPE
  chip as a `LogChip`, the overflow menu, and a muted line "Rest m:ss" for compound exercises.
- Set rows are flat with a hairline under each: set number in accent mono, the weight stepper and reps field
  as now (same components, same behaviour), the optional RPE field, the done checkbox. The "Last: …" line
  stays under the row in muted mono.
- `RestTimerBar`: flat bar with 6 dp corners, exercise name, remaining time in accent mono, −15 / +15 / Skip
  as text buttons, and a 2 dp progress line.

The same editor is used when a past session is edited from History; it must keep working there.

### H — History

- Year header: a `RuleBlock` row (primary when open, outlineVariant when closed) with the year as a title,
  "<n> workouts" in muted mono and a chevron. All collapsed by default, as now.
- Session row: `LogRow` with the date in accent mono ("08 Dec Tue"), the template name or "Freestyle", and on
  the right "<sets> · <volume>" in muted mono. The first notes line, when present, as a muted second line.
- Session detail: date and start–end time in muted mono; **new:** three `StatTile`s (minutes, sets, volume);
  the session editor below as now.

### P — Programs

- Rotation: program name with an "Active" chip; slots as numbered `LogRow`s in mono; the next slot has the
  accent rule and "Next" in accent; planned sets per muscle as rows with a `MiniBar` and a mono count.
  Add, remove, reorder and skip controls stay.
- Templates list: `LogRow`s.
- Template editor: each exercise a `RuleBlock` (primary compound, outlineVariant isolation) with the name,
  the move / replace / remove icons, and for compound a muted line "1RM … · rest …" (rest still opens the
  picker). The folded summary is a `LogRow` in mono with the resulting weight in accent when all sets are
  equal. Unfolded set rows are flat with hairlines. Isolation shows the Sets and Reps fields. "Add exercise"
  is a `QuietButton`.

### S — Stats

- Tabs stay; every `FilterChip` becomes a `LogChip` in a `LogChipRow`.
- e1RM: the exercise selector is a `QuietButton`-like outlined row with a chevron; "Best" becomes a
  `RuleBlock` with a `LogLabel` ("Best · <date>") and the figure large in accent mono; session rows are
  `LogRow`s: date, source set muted, e1RM in accent, all mono. Selection highlight stays.
- Weekly load, muscles: week navigation as now; muscle rows with name, `MiniBar`, and sets and volume in
  mono; the selected trend muscle's name in accent.
- Weekly load, exercise: week rows as `LogRow`s: date, sets muted, volume in accent, mono.
- Bodyweight: the change figure moves above the chart as a `RuleBlock` with `LogLabel` "Change · 7-day
  average" and the figure in accent mono; "Log" is a `PrimaryButton`; entries are `LogRow`s.
- `Charts.kt`: the Vico line and column charts must draw in `MaterialTheme.colorScheme.primary` (they are
  the library's default blue today) and the Sets chart must not show fractional axis ticks.
- Volumes through `Units.formatVolume` in rows; chart axes stay numeric.

### L — Library and settings

- Library: `LogChip`s for Compound / Isolation; exercise rows as `LogRow`s with the name left and the muscles
  on the right in muted mono; muscles tab the same; the add button becomes a square-cornered FAB or a
  `PrimaryButton`-styled "New". Exercise detail restyled with `LogLabel`s and rows.
- Settings: groups under `LogLabel`s ("Units and display", "Rest timer", "Data"); each setting a `LogRow`
  with the name left and its value or control right (values in accent mono); unit as two `LogChip`s;
  backup export / import as two `QuietButton`s side by side. The 1RM list and CSV import screens get the same
  rows, labels and chips.
