import { useState } from 'react';
import { api } from '../../db/client';
import type { BodyweightEntry, WeekStart, WeightUnit } from '../../db/types';
import { todayLocal } from '../../domain/dates';
import { formatWeight, parseWeight, unitLabel } from '../../domain/units';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { NumberField } from '../common/NumberField';
import { PrimaryButton } from '../common/PrimaryButton';
import { QuietButton } from '../common/QuietButton';
import { Sheet } from '../common/Sheet';
import { commitFocused } from '../workout/actions';
import { CalendarSheet } from './CalendarSheet';
import styles from './BodyweightEntryEditor.module.css';
import { formatDay } from './format';

interface BodyweightEntryEditorProps {
  open: boolean;
  entry: BodyweightEntry;
  /** All entries, to warn when the new day already has one. */
  entries: BodyweightEntry[];
  unit: WeightUnit;
  weekStart: WeekStart;
  run: (action: () => Promise<unknown>) => Promise<void>;
  onClose: () => void;
}

/** Sheet for changing the day or weight of one entry, or deleting it. Give it a new `key` for each entry opened. */
export function BodyweightEntryEditor({ open, entry, entries, unit, weekStart, run, onClose }: BodyweightEntryEditorProps) {
  const [date, setDate] = useState(entry.localDate);
  const [text, setText] = useState(formatWeight(entry.weightKg, unit));
  const [pickingDate, setPickingDate] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const kg = parseWeight(text, unit);
  const valid = kg !== null && kg > 0;
  const replacesOther = date !== entry.localDate && entries.some((e) => e.localDate === date);

  function save() {
    commitFocused();
    if (!valid) return;
    onClose();
    void run(() => api.bodyweight.editBodyweight(entry.id, date, kg));
  }

  function remove() {
    setDeleting(false);
    onClose();
    void run(() => api.bodyweight.deleteBodyweight(entry.id));
  }

  return (
    <>
      <Sheet open={open} title="Edit entry" onClose={onClose}>
        <div className={styles.edit}>
          <button type="button" className={styles.date} onClick={() => setPickingDate(true)}>
            <Icon name="calendar" size={20} />
            <span>{formatDay(date)}</span>
          </button>
          {replacesOther && <p className={styles.warning}>This day already has an entry; it will be replaced.</p>}
          <LogLabel text={`Weight (${unitLabel(unit)})`} />
          <NumberField value={text} onInput={setText} onChange={setText} step={0.1} min={0} decimals={2} label="Weight" />
          <div className={styles.buttons}>
            <QuietButton text="Delete" danger onClick={() => setDeleting(true)} />
            <PrimaryButton text="Save" disabled={!valid} onClick={save} />
          </div>
        </div>
      </Sheet>

      <CalendarSheet
        open={pickingDate}
        title="Day of the entry"
        value={date}
        max={todayLocal()}
        weekStart={weekStart}
        onPick={setDate}
        onClose={() => setPickingDate(false)}
      />

      <ConfirmDialog
        open={deleting}
        title="Delete entry"
        text={`Delete the entry for ${formatDay(entry.localDate)}?`}
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </>
  );
}
