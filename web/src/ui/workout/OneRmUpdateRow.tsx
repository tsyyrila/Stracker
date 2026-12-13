import type { WeightUnit } from '../../db/types';
import { formatWeight, formatWeightWithUnit, parseWeight, unitLabel } from '../../domain/units';
import type { OneRmProposal } from '../../repo/programs';
import { LogRow } from '../common/LogRow';
import { NumberField } from '../common/NumberField';
import styles from './BlockEnd.module.css';

export interface OneRmEdit { checked?: boolean; kg?: number | null }

interface OneRmUpdateRowProps {
  proposal: OneRmProposal;
  kg: number | null;
  checked: boolean;
  unit: WeightUnit;
  onEdit: (exerciseId: number, patch: OneRmEdit) => void;
}

/** One lift of the 1RM update: a checkbox, where the proposal comes from, and the editable new 1RM. */
export function OneRmUpdateRow({ proposal: p, kg, checked, unit, onEdit }: OneRmUpdateRowProps) {
  return (
    <LogRow>
      <input
        type="checkbox"
        className={styles.check}
        checked={checked}
        disabled={kg === null}
        aria-label={`Update ${p.exerciseName}`}
        onChange={(e) => onEdit(p.exerciseId, { checked: e.target.checked })}
      />
      <span className={styles.lift}>
        <span>{p.exerciseName}</span>
        <span className={styles.hint}>
          {p.source
            ? `From ${p.source.reps} × ${formatWeightWithUnit(p.source.weightKg, unit)}, ${p.source.date}`
            : 'No completed set in this block'}
        </span>
        <span className={styles.hint}>Now {p.currentKg === null ? '–' : formatWeightWithUnit(p.currentKg, unit)}</span>
      </span>
      <NumberField
        className={styles.field}
        value={formatWeight(kg, unit)}
        placeholder={unitLabel(unit)}
        label={`New 1RM of ${p.exerciseName}`}
        onChange={(text) => {
          if (text.trim() === '') {
            onEdit(p.exerciseId, { kg: null, checked: false });
            return true;
          }
          const parsed = parseWeight(text, unit);
          if (parsed === null || parsed <= 0) return false;
          onEdit(p.exerciseId, { kg: parsed, checked: true });
        }}
      />
    </LogRow>
  );
}
