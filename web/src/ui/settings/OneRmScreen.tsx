import { useState } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS, type ExerciseType } from '../../db/types';
import { exerciseTypeLabel } from '../../domain/exerciseType';
import { formatWeight, formatWeightWithUnit, parseWeight, roundToStep, unitLabel } from '../../domain/units';
import { back } from '../../router';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { Icon } from '../common/Icon';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { NumberField } from '../common/NumberField';
import { QuietButton } from '../common/QuietButton';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import styles from './OneRmScreen.module.css';

const TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION'];

export function OneRmScreen() {
  const unit = (useSettings() ?? DEFAULT_SETTINGS).unit;
  const allRows = useLiveQuery(
    ['exercise', 'set_entry', 'session_exercise', 'workout_session', 'setting'],
    () => api.stats.oneRmRows(),
    [],
  );
  const [type, setType] = useState<ExerciseType>('COMPOUND');
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState<'adopt' | 'clear' | null>(null);
  const [error, setError] = useState('');

  // Both bulk actions apply to the rows shown, so the type and the search narrow them.
  const q = query.trim().toLowerCase();
  const rows = (allRows ?? []).filter(
    (r) => r.exercise.type === type && (q === '' || r.exercise.name.toLowerCase().includes(q)),
  );
  const adoptable = rows.filter((r) => r.estimateKg !== null);
  const clearable = rows.filter((r) => r.exercise.oneRmKg !== null);
  const scope = ` ${exerciseTypeLabel(type).toLowerCase()}${q ? ' shown' : ''}`;

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  // Returns false for rejected text, so the field shows the stored value again.
  function setOneRm(id: number, text: string): boolean {
    const t = text.trim();
    const kg = t === '' ? null : parseWeight(t, unit);
    if (t !== '' && (kg === null || kg <= 0)) return false;
    void run(() => api.library.setOneRm(id, kg));
    return true;
  }

  function adopt(id: number, estimateKg: number) {
    void run(() => api.library.setOneRm(id, roundToStep(estimateKg, unit)));
  }

  function adoptAll() {
    const updates = adoptable.flatMap((r) =>
      r.estimateKg === null ? [] : [{ id: r.exercise.id, oneRmKg: roundToStep(r.estimateKg, unit) }],
    );
    setConfirm(null);
    void run(() => api.stats.setOneRms(updates));
  }

  function clearAll() {
    const updates = clearable.map((r) => ({ id: r.exercise.id, oneRmKg: null }));
    setConfirm(null);
    void run(() => api.stats.setOneRms(updates));
  }

  return (
    <div className="screen">
      <TopBar title="1RM per exercise" onBack={() => back('/settings')} />
      <div className="screen-body">
        <LogChipRow>
          {TYPES.map((t) => (
            <LogChip key={t} text={exerciseTypeLabel(t)} selected={type === t} onClick={() => setType(t)} />
          ))}
        </LogChipRow>
        <div className={styles.search}>
          <Icon name="search" size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search"
            autoComplete="off"
          />
        </div>
        <div className={styles.actions}>
          <QuietButton text="Adopt all" disabled={adoptable.length === 0} onClick={() => setConfirm('adopt')} className={styles.half} />
          <QuietButton text="Clear all" disabled={clearable.length === 0} onClick={() => setConfirm('clear')} className={styles.half} />
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.label}><LogLabel text={`Exercises (${unitLabel(unit)})`} /></div>
        {allRows !== undefined && rows.length === 0 && <EmptyState text="No exercises" />}
        <div>
          {rows.map((row) => (
            <LogRow key={row.exercise.id}>
              <div className={styles.name}>
                <span>{row.exercise.name}</span>
                <MonoText
                  className={styles.estimate}
                  text={row.estimateKg === null ? 'No estimate yet' : `Estimate ${formatWeightWithUnit(row.estimateKg, unit)}`}
                />
              </div>
              <NumberField
                className={styles.rm}
                value={formatWeight(row.exercise.oneRmKg, unit)}
                onChange={(text) => setOneRm(row.exercise.id, text)}
                label={`1RM of ${row.exercise.name}`}
                placeholder="–"
              />
              <button
                type="button"
                className={styles.adopt}
                disabled={row.estimateKg === null}
                onClick={() => row.estimateKg !== null && adopt(row.exercise.id, row.estimateKg)}
              >
                Adopt
              </button>
            </LogRow>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={confirm === 'adopt'}
        title="Adopt all estimates"
        text={`Set the 1RM of the ${adoptable.length} exercises${scope} that have an estimate to that estimate? Current 1RM values are overwritten.`}
        confirmLabel="Adopt all"
        onConfirm={adoptAll}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'clear'}
        title="Clear all 1RM values"
        text={`Remove the 1RM from the ${clearable.length} exercises${scope} that have one? Saved workouts then fall back to the weights of the last session.`}
        confirmLabel="Clear all"
        danger
        onConfirm={clearAll}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
