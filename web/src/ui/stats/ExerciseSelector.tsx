import { Icon } from '../common/Icon';
import styles from './ExerciseSelector.module.css';

interface ExerciseSelectorProps {
  /** Name of the chosen exercise; null shows the prompt. */
  name: string | null;
  onClick: () => void;
  /** Shows a clear button while an exercise is chosen. */
  onClear?: () => void;
}

/** Outlined row naming the chosen exercise; opens the picker. */
export function ExerciseSelector({ name, onClick, onClear }: ExerciseSelectorProps) {
  return (
    <div className={`${styles.wrap} ${styles.row}`}>
      <button type="button" className={styles.selector} onClick={onClick}>
        <span className={styles.name}>{name ?? 'Pick an exercise'}</span>
        <Icon name="chevron-down" size={20} />
      </button>
      {name !== null && onClear && (
        <button type="button" className={styles.clear} onClick={onClear} aria-label="Clear exercise">
          <Icon name="x" size={20} />
        </button>
      )}
    </div>
  );
}
