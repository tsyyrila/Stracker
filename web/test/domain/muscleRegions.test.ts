import { describe, expect, it } from 'vitest';
import { groupMuscles, LOAD_GROUPS, loadGroupOf } from '../../src/domain/muscleRegions';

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

describe('loadGroupOf', () => {
  it('puts every seeded muscle but abs in one of Chest, Back, Legs and Arms', () => {
    expect(LOAD_GROUPS.map((g) => g.label)).toEqual(['Chest', 'Back', 'Legs', 'Arms']);
    const seeded = named(
      'Chest', 'Lats', 'Upper back', 'Lower back', 'Front delts', 'Side delts', 'Rear delts', 'Biceps', 'Triceps',
      'Forearms', 'Abs', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Neck',
    );
    const groupOf = loadGroupOf(seeded);
    const of = (name: string) => groupOf.get(seeded.find((m) => m.name === name)!.id);
    expect(['Chest', 'Front delts', 'Side delts'].map(of)).toEqual(['Chest', 'Chest', 'Chest']);
    expect(['Lats', 'Upper back', 'Lower back', 'Rear delts'].map(of)).toEqual(['Back', 'Back', 'Back', 'Back']);
    expect(['Quads', 'Hamstrings', 'Glutes', 'Calves'].map(of)).toEqual(['Legs', 'Legs', 'Legs', 'Legs']);
    expect(['Biceps', 'Triceps', 'Forearms'].map(of)).toEqual(['Arms', 'Arms', 'Arms']);
    expect(of('Abs')).toBeUndefined();
    expect(of('Neck')).toBeUndefined();
  });
});
