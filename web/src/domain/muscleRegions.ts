interface MuscleRegion {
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
