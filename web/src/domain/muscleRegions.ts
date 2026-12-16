export interface MuscleRegion {
  label: string;
  /** Lower-case muscle names in display order. */
  names: string[];
}

export interface MuscleGroup<T> {
  label: string;
  muscles: T[];
}

export const MUSCLE_REGIONS: MuscleRegion[] = [
  { label: 'Chest and shoulders', names: ['chest', 'front delts', 'side delts', 'rear delts'] },
  { label: 'Back', names: ['lats', 'upper back', 'lower back'] },
  { label: 'Arms', names: ['biceps', 'triceps', 'forearms'] },
  { label: 'Core', names: ['abs'] },
  { label: 'Legs', names: ['quads', 'hamstrings', 'glutes', 'calves'] },
];

/**
 * The four groups the weekly load opens with. The pushing delts sit with the chest and the rear delts with the back;
 * abs and muscles added by the user belong to no group and show only under All muscles.
 */
export const LOAD_GROUPS: MuscleRegion[] = [
  { label: 'Chest', names: ['chest', 'front delts', 'side delts'] },
  { label: 'Back', names: ['lats', 'upper back', 'lower back', 'rear delts'] },
  { label: 'Legs', names: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { label: 'Arms', names: ['biceps', 'triceps', 'forearms'] },
];

/** Muscle id to the label of its load group; muscles in no group are left out. */
export function loadGroupOf(muscles: { id: number; name: string }[]): Map<number, string> {
  const result = new Map<number, string>();
  for (const m of muscles) {
    const group = LOAD_GROUPS.find((g) => g.names.includes(m.name.toLowerCase()));
    if (group) result.set(m.id, group.label);
  }
  return result;
}

const OTHER_LABEL = 'Other';

/** Groups muscles by body region in display order; unknown names go last under "Other", sorted by name. */
export function groupMuscles<T extends { name: string }>(muscles: T[]): MuscleGroup<T>[] {
  const known = new Set(MUSCLE_REGIONS.flatMap((r) => r.names));
  const byName = (name: string) => muscles.find((m) => m.name.toLowerCase() === name);

  const groups: MuscleGroup<T>[] = MUSCLE_REGIONS.map((region) => ({
    label: region.label,
    muscles: region.names.flatMap((name) => byName(name) ?? []),
  }));
  const other = muscles
    .filter((m) => !known.has(m.name.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  groups.push({ label: OTHER_LABEL, muscles: other });

  return groups.filter((g) => g.muscles.length > 0);
}
