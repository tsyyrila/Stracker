# Plan: Lift achievements

**Status:** implemented (layout A: plate rows; unlock card T2: celebration over a scrim; 100 XP per month; overhead
press and incline bench press added to the big three)

## Objective

A fourth Stats tab with 25 achievements: squat, bench press, deadlift, overhead press and incline bench press, five
weights each. Each is a tile with pixel art of the lift carrying the plates for the weight on a 20 kg bar, edged
bronze, silver, gold, titanium or purple. Unlocking one gives XP toward the level, and finishing a workout that unlocks one shows a card.
Restoring a backup or importing a CSV recalculates them without a card.

## Rules

All numbers are constants in `domain/achievements.ts`.

- **Lifts.** Exercises named Squat, Bench press, Deadlift, Overhead press and Incline bench press, case ignored.
  Variations (Front squat, Dumbbell shoulder press, Incline dumbbell press) do not count.
- **Unlock.** The first finished session with a completed set of at least one rep at or above the weight, warmups
  included. Derived from history each time, never stored.
- **XP.** `round(months × XP_PER_MONTH (100))`, with the months an average lifter needs to reach each weight kept in
  an explicit table per lift (`LIFTS`).

| Tier | Deadlift kg / XP | Squat kg / XP | Bench kg / XP | Overhead press kg / XP | Incline kg / XP |
|---|---|---|---|---|---|
| Bronze | 60 / 75 | 60 / 125 | 60 / 250 | 40 / 200 | 60 / 600 |
| Silver | 100 / 900 | 100 / 1 500 | 100 / 3 000 | 60 / 2 400 | 100 / 6 000 |
| Gold | 140 / 2 700 | 140 / 4 500 | 140 / 9 000 | 80 / 7 200 | 120 / 11 000 |
| Titanium | 180 / 6 300 | 180 / 10 500 | 180 / 21 000 | 100 / 15 000 | 140 / 17 000 |
| Purple | 220 / 7 200 | 220 / 12 000 | 220 / 24 000 | 120 / 22 000 | 180 / 25 000 |

The big three are 103 050 XP, overhead press 46 800 and incline 59 600: 209 450 for all 25, about 47% of level 100
(441 045). The streak multiplier does not apply.
- **Plates.** The art loads the weight on a 20 kg bar: per side (kg − 20) / 2 as greedy 20, 10, 5 and 2.5 kg plates,
  drawn 13, 9, 7 and 5 px tall. The unlock card says "N plates" for whole 20 kg plates, otherwise "10 kg a side".

- **Announcement.** Only from Finish: achievements locked without the finished session and unlocked with it. A
  backdated session that only moves an unlock earlier announces nothing.

## Code

- `domain/achievements.ts`: the `LIFTS` table, XP, `platesPerSide`, `evaluateAchievements`, `unlockedXp`, `newlyUnlocked`.
- `repo/achievements.ts`: one grouped query for each finished session's heaviest completed set per lift;
  `getAchievements`, `getNewAchievements`.
- `domain/progress.ts`: `computeProgress` takes the achievement XP as `bonusXp`; `repo/progress.ts` adds it, and
  `getSessionAward` lists the new achievements with the level each reaches.
- `ui/stats/LiftArt.tsx`: the logo squirrel in five front-view poses (squat, bench, deadlift, overhead press, incline bench with a tall
  backrest) on a 48 × 30 grid, plates drawn from the weight.
- `ui/stats/AchievementsTab.tsx`, `CelebrationHost.tsx` with its queue in `celebration.ts`, colours in `tiers.ts`.
- Tests: `test/domain/achievements.test.ts`, `test/repo/achievements.test.ts`, and `test/repo/progress.test.ts`.

## Left out

- Achievements for other lifts, rep records or totals.
- Sound or haptics on unlock.
