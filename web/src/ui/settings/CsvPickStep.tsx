import { PrimaryButton } from '../common/PrimaryButton';
import styles from './CsvImportScreen.module.css';

interface CsvPickStepProps {
  loading: boolean;
  error: string;
  onChoose: () => void;
}

export function CsvPickStep({ loading, error, onChoose }: CsvPickStepProps) {
  return (
    <>
      <p className={styles.intro}>
        Adds workouts from a CSV file to the existing history. One row per set; columns are found by their header:
        date and exercise are required, and workout, set, weight, unit, reps, rpe, warmup and note are optional.
        Nothing is written before the preview is confirmed.
      </p>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.pad}>
        <PrimaryButton
          text={loading ? 'Reading…' : 'Choose CSV file'}
          disabled={loading}
          onClick={onChoose}
          className={styles.wide}
        />
      </div>
    </>
  );
}
