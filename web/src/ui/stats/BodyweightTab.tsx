import { useState } from 'react';
import { api } from '../../db/client';
import type { WeekStart, WeightUnit } from '../../db/types';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { BodyweightChartSection } from './BodyweightChartSection';
import { BodyweightEntryList } from './BodyweightEntryList';
import { BodyweightLogForm } from './BodyweightLogForm';
import styles from './BodyweightTab.module.css';

interface BodyweightTabProps {
  unit: WeightUnit;
  weekStart: WeekStart;
}

/** Stats tab: log bodyweight, see the trend with its 7-day average, and edit past entries. */
export function BodyweightTab({ unit, weekStart }: BodyweightTabProps) {
  const entries = useLiveQuery(['bodyweight_entry'], () => api.bodyweight.listBodyweight(), []) ?? [];
  const [error, setError] = useState('');

  /** Runs a write and shows its failure under the log form. */
  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <>
      <BodyweightLogForm entries={entries} unit={unit} weekStart={weekStart} run={run} />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <BodyweightChartSection entries={entries} unit={unit} />
      <BodyweightEntryList entries={entries} unit={unit} weekStart={weekStart} run={run} />
    </>
  );
}
