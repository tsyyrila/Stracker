# Plan: Big-three achievements

**Status:** implemented (layout A: plate rows; unlock card T2: celebration over a scrim; 100 XP per month)

## Objective

A fourth Stats tab with fifteen achievements: squat, bench press and deadlift at 1 to 5 plates a side (60, 100, 140,
180, 220 kg). Each is a tile with pixel art of the lift carrying that many plates, edged bronze, silver, gold,
titanium or purple. Unlocking one gives XP toward the level, and finishing a workout that unlocks one shows a card.
Restoring a backup or importing a CSV recalculates them without a card.

## Rules

All numbers are constants in `domain/achievements.ts`.

- **Lifts.** Exercises named Squat, Bench press and Deadlift, case ignored. Variations do not count.
- **Unlock.** The first finished session with a completed set of at least one rep at or above the weight, warmups
  included. Derived from history each time, never stored.
- **XP.** `XP_PER_MONTH (100) × BASE_MONTHS[plates] × LIFT_DIFFICULTY[lift]`, months 1, 12, 36, 84, 96 and
  factors deadlift 0.75, squat 1.25, bench 2.5.

| Plates | kg | Deadlift | Squat | Bench |
|---|---|---|---|---|
| 1 | 60 | 75 | 125 | 250 |
| 2 | 100 | 900 | 1 500 | 3 000 |
| 3 | 140 | 2 700 | 4 500 | 9 000 |
| 4 | 180 | 6 300 | 10 500 | 21 000 |
| 5 | 220 | 7 200 | 12 000 | 24 000 |

All fifteen are 103 050 XP, about 23% of level 100 (441 045). The streak multiplier does not apply.

- **Announcement.** Only from Finish: achievements locked without the finished session and unlocked with it. A
  backdated session that only moves an unlock earlier announces nothing.

## Code

- `domain/achievements.ts`: targets, XP, `evaluateAchievements`, `unlockedXp`, `newlyUnlocked`.
- `repo/achievements.ts`: one grouped query for each finished session's heaviest completed set per lift;
  `getAchievements`, `getNewAchievements`.
- `domain/progress.ts`: `computeProgress` takes the achievement XP as `bonusXp`; `repo/progress.ts` adds it, and
  `getSessionAward` lists the new achievements with the level each reaches.
- `ui/stats/LiftArt.tsx`: the logo squirrel in three front-view poses on a 48 × 30 grid, plates drawn from the count.
- `ui/stats/AchievementsTab.tsx`, `CelebrationHost.tsx` with its queue in `celebration.ts`, colours in `tiers.ts`.
- Tests: `test/domain/achievements.test.ts`, `test/repo/achievements.test.ts`, and `test/repo/progress.test.ts`.

## Left out

- Achievements for other lifts, rep records or totals.
- Sound or haptics on unlock.
