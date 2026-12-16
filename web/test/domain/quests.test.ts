import { describe, expect, it } from 'vitest';
import { addDays, dayOfWeek } from '../../src/domain/dates';
import { xpForLevel } from '../../src/domain/progress';
import {
  QUEST_SINCE, QUESTS_LEVEL, QUESTS_START, questsUnlocked, weekQuests,
  type Quest, type QuestExercise, type QuestId, type QuestInput, type QuestSet,
} from '../../src/domain/quests';

const SQUAT = 1;
const BENCH = 2;
const ROW = 3;
const CALF = 4;
const WRIST = 5;
const CRUNCH = 6;
const exercises = new Map<number, QuestExercise>([
  [SQUAT, { name: 'Squat', primaryMuscles: ['Quads'] }],
  [BENCH, { name: 'Bench press', primaryMuscles: ['Chest'] }],
  [ROW, { name: 'Barbell row', primaryMuscles: ['Back'] }],
  [CALF, { name: 'Calf raise', primaryMuscles: ['calves'] }],
  [WRIST, { name: 'Wrist curl', primaryMuscles: ['Forearms'] }],
  [CRUNCH, { name: 'Crunch', primaryMuscles: ['Abs'] }],
]);

const set = (localDate: string, exerciseId = SQUAT, weightKg: number | null = 50, reps = 5): QuestSet => ({
  localDate, exerciseId, weightKg, reps,
});
const times = (n: number, make: () => QuestSet) => Array.from({ length: n }, make);

// Per week of the four before: 10 squat sets of 100 x 5 and 10 bench sets of 60 x 5, which is 8 t and 20 sets.
function history(weekStart: string): QuestSet[] {
  return [1, 2, 3, 4].flatMap((k) => {
    const date = addDays(weekStart, -7 * k + 1);
    return [...times(10, () => set(date, SQUAT, 100)), ...times(10, () => set(date, BENCH, 60))];
  });
}

function input(weekStart: string, week: QuestSet[] = [], bodyweightDates: string[] = [], past = history(weekStart)): QuestInput {
  return { weekStart, sets: [...past, ...week], exercises, bodyweightDates };
}

const weekOf = (i: number) => addDays(QUESTS_START, 7 * i);

/** The first week whose quests include `id`, with its quest. */
function find(id: QuestId): { weekStart: string; quest: Quest } {
  for (let i = 0; i < 200; i++) {
    const quest = weekQuests(input(weekOf(i))).find((q) => q.id === id);
    if (quest) return { weekStart: weekOf(i), quest };
  }
  throw new Error(`${id} never drawn`);
}

const done = (weekStart: string, id: QuestId, week: QuestSet[], bodyweightDates: string[] = []) =>
  weekQuests(input(weekStart, week, bodyweightDates)).find((q) => q.id === id)!;

describe('the gate', () => {
  it('opens at level 12 and not before the start date', () => {
    expect(QUESTS_LEVEL).toBe(12);
    expect(dayOfWeek(QUESTS_START)).toBe(1);
    expect(questsUnlocked(QUESTS_START, xpForLevel(12))).toBe(true);
    expect(questsUnlocked(QUESTS_START, xpForLevel(12) - 1)).toBe(false);
    expect(questsUnlocked(addDays(QUESTS_START, -7), xpForLevel(100))).toBe(false);
    expect(questsUnlocked(addDays(QUESTS_START, 70), xpForLevel(12))).toBe(true);
  });
});

describe('picking', () => {
  it('draws the same three for the same week and different ones over time', () => {
    const first = weekQuests(input(QUESTS_START));
    expect(first).toHaveLength(3);
    expect(weekQuests(input(QUESTS_START))).toEqual(first);
    const draws = new Set(Array.from({ length: 20 }, (_, i) => weekQuests(input(weekOf(i))).map((q) => q.id).join()));
    expect(draws.size).toBeGreaterThan(5);
  });

  it('uses every template over time and pays the table XP', () => {
    const xp = new Map<QuestId, number>();
    for (let i = 0; i < 60; i++) for (const q of weekQuests(input(weekOf(i)))) xp.set(q.id, q.xp);
    expect(Object.fromEntries(xp)).toEqual({
      'muscle-sets': 150, weekday: 150, heavy: 250, 'five-days': 300, 'more-sets': 200, volume: 250, bodyweight: 150,
      calves: 150, forearms: 150, abs: 200,
    });
  });

  it('keeps the draw of weeks before a quest was added', () => {
    const late = new Set<QuestId>(Object.keys(QUEST_SINCE) as QuestId[]);
    const old = new Map([...exercises].filter(([id]) => id <= ROW));
    for (let i = 0; i < 20; i++) {
      const w = weekOf(i);
      const ids = weekQuests(input(w)).map((q) => q.id);
      if (w < '2026-12-21') {
        expect(ids.some((id) => late.has(id))).toBe(false);
        expect(ids).toEqual(weekQuests({ ...input(w), exercises: old }).map((q) => q.id));
      }
    }
    expect(Array.from({ length: 60 }, (_, i) => weekQuests(input(weekOf(i)))).flat().some((q) => late.has(q.id))).toBe(true);
  });

  it('skips templates it cannot fill and still draws three', () => {
    const bare = new Map<number, QuestExercise>([[ROW, exercises.get(ROW)!]]);
    for (let i = 0; i < 40; i++) {
      const ids = weekQuests({ weekStart: weekOf(i), sets: [], exercises: bare, bodyweightDates: [] }).map((q) => q.id);
      expect(ids).toHaveLength(3);
      for (const id of ids) expect(['weekday', 'five-days', 'more-sets', 'bodyweight']).toContain(id);
    }
  });

  it('holds still while the week runs: targets come from the weeks before it', () => {
    for (let i = 0; i < 10; i++) {
      const w = weekOf(i);
      const quiet = weekQuests(input(w));
      const busy = weekQuests(input(w, times(60, () => set(addDays(w, 2), SQUAT, 180)), [w, addDays(w, 1), addDays(w, 2)]));
      expect(busy.map((q) => [q.id, q.text, q.target])).toEqual(quiet.map((q) => [q.id, q.text, q.target]));
    }
  });

  it('looks back four weeks and no further', () => {
    const w = weekOf(3);
    const old = times(300, () => set(addDays(w, -29), BENCH, 100));
    expect(weekQuests(input(w, [], [], [...history(w), ...old]))).toEqual(weekQuests(input(w)));
  });
});

describe('completion', () => {
  it('muscle-sets: 8 working sets of exercises with the muscle as primary', () => {
    const { weekStart, quest } = find('muscle-sets');
    const muscle = quest.text.split(' for ')[1];
    const exerciseId = muscle === 'Quads' ? SQUAT : BENCH;
    expect(quest.text).toBe(`8 sets for ${muscle}`);
    expect(done(weekStart, 'muscle-sets', times(7, () => set(weekStart, exerciseId)))).toMatchObject({ done: false, value: 7, target: 8 });
    expect(done(weekStart, 'muscle-sets', times(8, () => set(weekStart, exerciseId)))).toMatchObject({ done: true, value: 8 });
    expect(done(weekStart, 'muscle-sets', times(8, () => set(weekStart, ROW))).done).toBe(false);
  });

  it.each([
    ['calves', CALF, 10, 'Calves'],
    ['forearms', WRIST, 8, 'Forearms'],
    ['abs', CRUNCH, 12, 'Abs'],
  ] as const)('%s: a fixed number of sets with the muscle as primary, in any case', (id, exerciseId, target, muscle) => {
    const { weekStart, quest } = find(id);
    expect(weekStart >= QUEST_SINCE[id]!).toBe(true);
    expect(quest.text).toBe(`${target} sets for ${muscle}`);
    expect(done(weekStart, id, times(target - 1, () => set(weekStart, exerciseId)))).toMatchObject({ done: false, value: target - 1, target });
    expect(done(weekStart, id, times(target, () => set(weekStart, exerciseId)))).toMatchObject({ done: true, value: target });
    expect(done(weekStart, id, times(target, () => set(weekStart, ROW))).done).toBe(false);
  });

  it('fixed muscle quests: not offered without an exercise for the muscle', () => {
    const bare = new Map([...exercises].filter(([id]) => id <= ROW));
    for (let i = 0; i < 60; i++) {
      const ids = weekQuests({ ...input(weekOf(i)), exercises: bare }).map((q) => q.id);
      for (const id of ['calves', 'forearms', 'abs'] as const) expect(ids).not.toContain(id);
    }
  });

  it('never asks for the same muscle twice in a week', () => {
    // Calves trained in the weeks before makes muscle-sets able to pick them too.
    const past = [1, 2, 3, 4].flatMap((k) => times(5, () => set(addDays(weekOf(0), -7 * k), CALF)));
    for (let i = 0; i < 100; i++) {
      const w = weekOf(i);
      const texts = weekQuests(input(w, [], [], [...history(w), ...past.map((s) => ({ ...s, localDate: addDays(s.localDate, 7 * i) }))]))
        .map((q) => q.text.split(' for ')[1]?.toLowerCase())
        .filter(Boolean);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });

  it('weekday: a training day on that weekday', () => {
    const { weekStart, quest } = find('weekday');
    const name = quest.text.replace('Train on ', '');
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    expect(['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']).toContain(name);
    const index = names.indexOf(name);
    const date = addDays(weekStart, (index - 1 + 7) % 7);
    expect(done(weekStart, 'weekday', [set(date)]).done).toBe(true);
    expect(done(weekStart, 'weekday', [set(weekStart)]).done).toBe(false);
    expect(done(weekStart, 'weekday', []).done).toBe(false);
  });

  it('heavy: a working set at 85% of the best e1RM before the week', () => {
    const { weekStart, quest } = find('heavy');
    const bench = quest.text.includes('Bench press');
    const exerciseId = bench ? BENCH : SQUAT;
    // History: 60 x 5 on bench and 100 x 5 on squat, Epley e1RM = w * (1 + 5 / 30).
    const limit = (bench ? 60 : 100) * (1 + 5 / 30) * 0.85;
    expect(quest.text).toBe(`A ${bench ? 'Bench press' : 'Squat'} set at 85% of 1RM`);
    expect(done(weekStart, 'heavy', [set(weekStart, exerciseId, limit - 0.5)]).done).toBe(false);
    expect(done(weekStart, 'heavy', [set(weekStart, exerciseId, limit)])).toMatchObject({ done: true, value: 1, target: 1 });
    expect(done(weekStart, 'heavy', [set(weekStart, ROW, 500)]).done).toBe(false);
  });

  it('heavy: uses only sets before the week, of 1 to 12 reps, and matches the name in any case', () => {
    const { weekStart } = find('heavy');
    const name = find('heavy').quest.text.includes('Bench press') ? 'Bench press' : 'Squat';
    const id = name === 'Bench press' ? BENCH : SQUAT;
    const lower = new Map<number, QuestExercise>([[id, { name: name.toUpperCase(), primaryMuscles: [] }]]);
    const heavyOf = (sets: QuestSet[]) =>
      weekQuests({ weekStart, sets, exercises: lower, bodyweightDates: [] }).find((q) => q.id === 'heavy');
    const before = addDays(weekStart, -3);

    expect(heavyOf([set(before, id, 100, 5)])).toBeDefined();
    expect(heavyOf([set(weekStart, id, 100, 5)])).toBeUndefined();
    expect(heavyOf([set(before, id, 100, 13)])).toBeUndefined();
    expect(heavyOf([set(before, id, null, 5)])).toBeUndefined();
    // 100 x 12 gives an e1RM of 140; 85% of it is 119.
    const sets = [set(before, id, 100, 12), set(weekStart, id, 118.9, 1)];
    expect(heavyOf(sets)).toMatchObject({ done: false });
    expect(heavyOf([...sets, set(weekStart, id, 119, 1)])).toMatchObject({ done: true });
  });

  it('heavy: not offered when the drawn lift has no earlier set', () => {
    for (let i = 0; i < 60; i++) {
      const ids = weekQuests(input(weekOf(i), [], [], [])).map((q) => q.id);
      expect(ids).not.toContain('heavy');
    }
  });

  it('five-days: five training days', () => {
    const { weekStart } = find('five-days');
    const days = (n: number) => Array.from({ length: n }, (_, d) => set(addDays(weekStart, d)));
    expect(done(weekStart, 'five-days', days(4))).toMatchObject({ done: false, value: 4, target: 5 });
    expect(done(weekStart, 'five-days', days(5))).toMatchObject({ done: true, value: 5 });
    expect(done(weekStart, 'five-days', [...days(5), ...days(5)]).value).toBe(5);
  });

  it('more-sets: 10% above the weekly average of the last four weeks, at least 20', () => {
    const { weekStart, quest } = find('more-sets');
    expect(quest).toMatchObject({ text: '22 working sets', target: 22 });
    expect(done(weekStart, 'more-sets', times(21, () => set(weekStart)))).toMatchObject({ done: false, value: 21 });
    expect(done(weekStart, 'more-sets', times(22, () => set(weekStart))).done).toBe(true);

    const sparse = weekQuests(input(weekStart, [], [], [])).find((q) => q.id === 'more-sets');
    expect(sparse).toMatchObject({ text: '20 working sets', target: 20 });
  });

  it('volume: 10% above the weekly tonnage, rounded to half a tonne', () => {
    const { weekStart, quest } = find('volume');
    expect(quest).toMatchObject({ text: 'Move 9 t', target: 9 });
    const short = done(weekStart, 'volume', [set(weekStart, SQUAT, 1799.8, 5)]);
    expect(short).toMatchObject({ done: false, value: 8.9 });
    expect(done(weekStart, 'volume', [set(weekStart, SQUAT, 1800, 5)])).toMatchObject({ done: true, value: 9 });
  });

  it('volume: left out when the last four weeks moved nothing', () => {
    for (let i = 0; i < 40; i++) {
      const ids = weekQuests(input(weekOf(i), [], [], [])).map((q) => q.id);
      expect(ids).not.toContain('volume');
    }
  });

  it('bodyweight: three entries dated in the week', () => {
    const { weekStart } = find('bodyweight');
    const dates = (n: number) => Array.from({ length: n }, (_, d) => addDays(weekStart, d));
    expect(done(weekStart, 'bodyweight', [], dates(2))).toMatchObject({ done: false, value: 2, target: 3 });
    expect(done(weekStart, 'bodyweight', [], dates(3))).toMatchObject({ done: true, value: 3 });
    expect(done(weekStart, 'bodyweight', [], [addDays(weekStart, -1), addDays(weekStart, 7), weekStart]).value).toBe(1);
  });

  it('ignores sets outside the week', () => {
    const { weekStart } = find('five-days');
    const outside = [addDays(weekStart, -1), addDays(weekStart, 7)].map((d) => set(d));
    expect(done(weekStart, 'five-days', outside).value).toBe(0);
  });
});
