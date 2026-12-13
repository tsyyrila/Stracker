import { useState } from 'react';
import { api } from '../../db/client';
import type { BodyweightEntry, WeekStart, WeightUnit } from '../../db/types';
import { todayLocal } from '../../domain/dates';
import { formatWeight, parseWeight, unitLabel } from '../../domain/units';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { NumberField } from '../common/NumberField';
import { PrimaryButton } from '../common/PrimaryButton';
import { commitFocused } from '../workout/actions';
import styles from './BodyweightLogForm.module.css';
import { CalendarSheet } from './CalendarSheet';
import { formatDay } from './format';

interface BodyweightLogFormProps {
  entries: BodyweightEntry[];
  unit: WeightUnit;
  weekStart: WeekStart;
  run: (action: () => Promise<unknown>) => Promise<void>;
}

/** Weight field, day picker and Log / Update button. The field shows the weight already logged for the chosen day. */
export function BodyweightLogForm({ entries, unit, weekStart, run }: BodyweightLogFormProps) {
  const today = todayLocal();
  const [date, setDate] = useState(today);
  const [picking, setPicking] = useState(false);

  const entry = entries.find((e) => e.localDate === date);
  const loggedText = entry ? formatWeight(entry.weightKg, unit) : '';
  const [text, setText] = useState(loggedText);
  const [seenLoggedText, setSeenLoggedText] = useState(loggedText);
  if (loggedText !== seenLoggedText) {
    setSeenLoggedText(loggedText);
    setText(loggedText);
  }

  const kg = parseWeight(text, unit);
  const valid = kg !== null && kg > 0;

  function log() {
    commitFocused();
    if (valid) void run(() => api.bodyweight.logBodyweight(date, kg));
  }

  return (
    <div className={styles.log}>
      <div className={styles.field}>
        <LogLabel text={`${date === today ? 'Today' : formatDay(date)} (${unitLabel(unit)})`} />
        <NumberField value={text} onInput={setText} onChange={setText} step={0.1} min={0} decimals={2} label="Bodyweight" />
      </div>
      <button type="button" className={styles.iconButton} aria-label="Pick the day to log for" onClick={() => setPicking(true)}>
        <Icon name="calendar" size={22} />
      </button>
      <PrimaryButton text={entry ? 'Update' : 'Log'} disabled={!valid} onClick={log} />
      <CalendarSheet
        open={picking}
        title="Day to log for"
        value={date}
        max={today}
        weekStart={weekStart}
        shortcut="Today"
        onPick={setDate}
        onClose={() => setPicking(false)}
      />
    </div>
  );
}
