# Plan: Settings page layout (web)

**Status:** folded into `react-port.md` as task T10 (implemented in React during the port, not on the Svelte code)

## Objective

Reorganize the web Settings screen ([SettingsMain.svelte](../../web/src/ui/settings/SettingsMain.svelte)) into
clear sections, with every row using one of three row types. Only the web app; Android stays as it is.

Finished means: the screen looks like the layout below, every existing setting and action still works (unit,
week start, highlight color, 1RM screen, backup export/import, CSV import), `npm run check` and `npm test` pass in
`web/`, and the screen has been checked in the `web-dev` preview at a phone width (375 px).

## Problems with the current page

- "Units and display" mixes the unit, week start, the 1RM formula and the color editor.
- The color editor always shows hex and R/G/B fields and is the largest block on the page.
- The 1RM formula has a picker with a single option (Epley).
- "Data" holds "1RM per exercise" (training setup) beside backup and CSV import.
- Row styles differ: "Unit" puts its chips beside the label, "Week starts on" stacks them below; "1RM per
  exercise" is a row with a chevron, CSV import is a full-width button.

## Target layout

```
GENERAL
  Unit                              [kg] [lb]
  Week starts on          [Mon] [Sun] [Sat]

TRAINING
  1RM per exercise                         >
    Used by template percentages

APPEARANCE
  Highlight color                    #378ADD
  [■][■][■][■][■][■][■][■]       [Custom…]
  (Custom… open:)  Hex [#378ADD]  R [55] G [138] B [221]

BACKUP AND DATA
  Last backup                          28 Nov
    No backup in the last 14 days. Export one now.   (only when stale, error color)
  [ Export backup ]  [ Import backup ]
  Import replaces all data and settings.
  <status message line>
  Import workouts from CSV                 >
    Adds to history after a preview
```

There is no rest timer section: the web app has no rest timer. `defaultRestSeconds` and `restTimerEnabled` stay
as they are (kept only for the backup round trip).

## Row types

Use only these three on the page:

1. **Choice row:** `LogRow` with the label on the left (`flex: 1`) and the `LogChip`s on the right. The chips
   wrap under the label only when they don't fit (`flex-wrap: wrap` on the row, chips group pushed right). Week
   start labels become `Mon` / `Sun` / `Sat` so the row fits at 375 px.
2. **Switch row:** label left, switch right. Not used yet; define it only if needed.
3. **Link row:** `LogRow` with `onclick`, a stacked label + hint on the left, `Icon name="chevron-right"` on the
   right. Used for "1RM per exercise" and "Import workouts from CSV".

The backup block (status, two buttons, note, message) is the one block that is not a row; keep it as it is now,
under its own section label.

## Code changes

### SettingsMain.svelte

- Section labels: `General`, `Training`, `Appearance`, `Backup and data` (via `LogLabel`, which already sets the
  label style).
- Merge the `.choice` markup into one choice-row pattern used for both Unit and Week starts on. Drop the
  `.choice` class if nothing else uses it.
- Remove the Estimated 1RM formula row. Leave `e1rmFormula` in settings, types, backup and stats untouched; only
  the UI goes. When a second formula is added, it comes back as a choice row under Training.
- Move the "1RM per exercise" row from Data to Training. Shorten its hint to "Used by template percentages".
- Replace the "Import workouts from CSV" `QuietButton` with a link row navigating to `/settings/csv-import`, hint
  "Adds to history after a preview". Keep it disabled-looking or a no-op while `busy`, as the button is now.
- Backup warning text: `No backup has been made yet. Export one now.` / `No backup in the last 14 days. Export one
  now.` Note text: `Import replaces all data and settings.` (the confirm dialog already gives the details).
- The `message` line stays in the backup block but should also show errors from `update()` (it already shares the
  same state; just make sure it stays visible there).

### ColorEditor.svelte

- Header row unchanged (label + hex in `MonoText`).
- Swatch row: the eight presets, then a `LogChip` "Custom…" pushed to the right (`margin-left: auto`), selected
  while the custom fields are open.
- The hex field and the R/G/B fields go into one row below, shown only while Custom is open. Local `$state`
  `customOpen = false`; no setting is stored.
- Open Custom automatically when the current color is not one of the presets, so a custom color is never hidden.
- Keep the sync and validation logic exactly as it is.

## Not in scope

- Android `SettingsScreens.kt`.
- `OneRmScreen`, `CsvImportScreen`, routing, settings storage, backup format.

## Verification

1. `npm run check` and `npm test` in `web/`.
2. Start `web-dev` from `.claude/launch.json`, open `/settings`, set the viewport to 375 × 812.
3. Check: unit and week chips change the setting; both link rows navigate; Custom… opens and closes the fields;
   a non-preset color opens Custom on load; export and import still work and show their message; the stale
   warning shows when `lastBackupAt` is null.
4. Screenshot the page at 375 px for the record.
