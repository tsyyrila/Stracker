import { Icon } from '../common/Icon';
import styles from './ExerciseSelector.module.css';

interface ExerciseSelectorProps {
  /** Name of the chosen exercise; null shows the prompt. */
  name: string | null;
  onClick: () => void;
}

/** Outlined row naming the chosen exercise; opens the picker. */
export function ExerciseSelector({ name, onClick }: ExerciseSelectorProps) {
  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.selector} onClick={onClick}>
        <span className={styles.name}>{name ?? 'Pick an exercise'}</span>
        <Icon name="chevron-down" size={20} />
      </button>
    </div>
  );
}
