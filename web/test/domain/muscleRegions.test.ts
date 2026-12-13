import { describe, expect, it } from 'vitest';
import { groupMuscles } from '../../src/domain/muscleRegions';

const named = (...names: string[]) => names.map((name, id) => ({ id, name }));
const namesOf = (group: { muscles: { name: string }[] }) => group.muscles.map((m) => m.name);

describe('groupMuscles', () => {
  it('orders groups upper body first and muscles inside a group as listed', () => {
    const groups = groupMuscles(named('Calves', 'Abs', 'Triceps', 'Rear delts', 'Chest', 'Lats', 'Quads'));
    expect(groups.map((g) => g.label)).toEqual(['Chest and shoulders', 'Back', 'Arms', 'Core', 'Legs']);
    expect(namesOf(groups[0])).toEqual(['Chest', 'Rear delts']);
    expect(namesOf(groups[4])).toEqual(['Quads', 'Calves']);
  });

  it('matches names case-insensitively', () => {
    const groups = groupMuscles(named('BICEPS', 'upper BACK'));
    expect(groups.map((g) => g.label)).toEqual(['Back', 'Arms']);
    expect(namesOf(groups[0])).toEqual(['upper BACK']);
  });

  it('puts unknown names under Other, sorted by name, after the regions', () => {
    const groups = groupMuscles(named('Neck', 'Chest', 'Adductors'));
    expect(groups.map((g) => g.label)).toEqual(['Chest and shoulders', 'Other']);
    expect(namesOf(groups[1])).toEqual(['Adductors', 'Neck']);
  });

  it('drops empty groups', () => {
    expect(groupMuscles([])).toEqual([]);
    expect(groupMuscles(named('Glutes')).map((g) => g.label)).toEqual(['Legs']);
  });
});
