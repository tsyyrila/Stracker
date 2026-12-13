import { useState } from 'react';
import type { BodyweightEntry, WeekStart, WeightUnit } from '../../db/types';
import { formatWeightWithUnit } from '../../domain/units';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { BodyweightEntryEditor } from './BodyweightEntryEditor';
import styles from './BodyweightEntryList.module.css';
import { formatRowDate } from './format';
import { SectionHeader } from './SectionHeader';

interface BodyweightEntryListProps {
  /** Oldest first. */
  entries: BodyweightEntry[];
  unit: WeightUnit;
  weekStart: WeekStart;
  run: (action: () => Promise<unknown>) => Promise<void>;
}

interface Editing {
  entry: BodyweightEntry;
  /** Changes on every open, so the editor starts from the entry again. */
  serial: number;
}

/** Entries newest first; tapping one opens its editor. */
export function BodyweightEntryList({ entries, unit, weekStart, run }: BodyweightEntryListProps) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  function openEditor(entry: BodyweightEntry) {
    setEditing({ entry, serial: (editing?.serial ?? 0) + 1 });
    setEditorOpen(true);
  }

  return (
    <>
      <SectionHeader text="Entries" />
      {[...entries].reverse().map((e) => (
        <LogRow key={e.id} onClick={() => openEditor(e)}>
          <MonoText text={formatRowDate(e.localDate)} className={styles.when} />
          <MonoText text={formatWeightWithUnit(e.weightKg, unit)} />
        </LogRow>
      ))}
      {editing && (
        <BodyweightEntryEditor
          key={editing.serial}
          open={editorOpen}
          entry={editing.entry}
          entries={entries}
          unit={unit}
          weekStart={weekStart}
          run={run}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </>
  );
}
