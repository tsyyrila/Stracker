import { LogChip } from '../common/LogChip';
import { LogRow } from '../common/LogRow';
import styles from './ChoiceRow.module.css';

interface ChoiceRowProps<T extends string> {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}

/** Label on the left, chips on the right; the chips wrap under the label when they do not fit. */
export function ChoiceRow<T extends string>({ label, options, value, onChange }: ChoiceRowProps<T>) {
  return (
    <LogRow className={styles.row}>
      <span className={styles.label}>{label}</span>
      <div className={styles.chips}>
        {options.map((o) => (
          <LogChip key={o.id} text={o.label} selected={value === o.id} onClick={() => onChange(o.id)} />
        ))}
      </div>
    </LogRow>
  );
}
