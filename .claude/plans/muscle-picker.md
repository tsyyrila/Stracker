# Plan: Muscle picker on the exercise page (web)

**Status:** folded into `react-port.md` as task T11

## Objective

Make choosing an exercise's muscles on the web exercise page
([ExerciseDetail.tsx](../../web/src/ui/library/ExerciseDetail.tsx)) quick to scan and use. Only the web app;
Android stays as it is.

Finished means: muscles are shown in labelled body-region groups, upper body first and lower body last; primary
and secondary chips differ in color; every existing behaviour still works (tap cycle, archived muscles that are
still mapped stay visible); `npm run typecheck`, `npm run lint` and `npm test` pass in `web/`; and the screen has
been checked in the `web-dev` preview at a phone width (375 px).

## Problems with the current picker

- All 15 muscles are one alphabetical chip cloud (Abs, Biceps, Calves, Chest, …), so related muscles are far
  apart and the eye has to search.
- Primary and secondary chips have the same fill; only the " · primary" / " · secondary" text tells them apart.
- That suffix changes the chip's width, so every tap reflows the cloud and chips jump to other lines.

## Target layout

```
MUSCLES                         ■ primary  ▣ secondary

Chest and shoulders
  [Chest] [Front delts] [Side delts] [Rear delts]
Back
  [Lats] [Upper back] [Lower back]
Arms
  [Biceps] [Triceps] [Forearms]
Core
  [Abs]
Legs
  [Quads] [Hamstrings] [Glutes] [Calves]
Other                           (only when it has muscles)
  [custom muscles, A–Z]
```

- Group order and the order inside each group are fixed as above (upper body → core → lower body).
- Muscles the user created themselves, or renamed to something unknown, go to "Other", sorted by name.
- A group with no visible muscles is not rendered.
- Chips keep a constant width: the role suffix is removed and the role is shown by color only.
  - none: outlined (as today)
  - primary: filled `--accent`, text `--on-accent` (as today's selected chip)
  - secondary: filled `--accent-container`, border `--accent`, text `--on-accent-container`
  Both tokens already follow the user's highlight color ([theme.ts](../../web/src/ui/common/theme.ts)).
- The tap cycle stays: none → primary → secondary → none.
- The long hint label ("Muscles · tap: primary, again: secondary, again: none") becomes the label "Muscles" with
  a small two-swatch legend on the same line.
- Each chip gets an `aria-label` that includes the role ("Chest, primary"), since color is no longer backed by
  visible text.

## Design decisions

- **Grouping lives in code, not in the database.** A fixed map from muscle name (case-insensitive) to region in
  a new `web/src/domain/muscleRegions.ts`. No schema change, so backups stay compatible with Android. The cost:
  a renamed seed muscle falls to "Other". Accepted.
- **`LogChip` gets one optional prop**, `tone?: 'accent' | 'tonal'` (default `'accent'`), applied only when
  `selected`. No new chip component.
- Group labels reuse `LogLabel`; chip rows keep the existing wrapping `.muscles` flex container, one per group.

## Changes

| File | Change |
|---|---|
| `web/src/domain/muscleRegions.ts` (new) | `MUSCLE_REGIONS` (ordered list of `{ label, names }`) and `groupMuscles(muscles)` returning `{ label, muscles }[]` in display order, empty groups dropped, unknown names under "Other" A–Z |
| `web/test/domain/muscleRegions.test.ts` (new) | order of groups and of muscles inside a group; case-insensitive match; unknown name → "Other"; empty groups dropped |
| `web/src/ui/common/LogChip.tsx`, `LogChip.module.css` | `tone` prop and `.tonal` style; optional `ariaLabel` prop |
| `web/src/ui/library/ExerciseDetail.tsx`, `ExerciseDetail.module.css` | render groups from `groupMuscles`; drop the text suffix; primary → `tone="accent"`, secondary → `tone="tonal"`; label with legend; group label spacing |

## Acceptance

- With the seed library, the exercise page shows the five groups in the order above and no "Other" group.
- A custom muscle appears under "Other"; archiving an unmapped muscle hides it, a mapped one stays.
- Tapping a chip never changes its width or moves other chips.
- Primary and secondary are visibly different at the default highlight color and at a light one (e.g. yellow);
  text stays readable on both.
- `npm run typecheck`, `npm run lint`, `npm test` pass in `web/`.

## Out of scope

Android, the database schema, the Library list and the Muscle detail screen, the role tap cycle itself.
