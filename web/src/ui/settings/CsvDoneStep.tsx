import { EmptyState } from '../common/EmptyState';
import { PrimaryButton } from '../common/PrimaryButton';
import styles from './CsvImportScreen.module.css';

interface CsvDoneStepProps {
  text: string;
  onDone: () => void;
}

export function CsvDoneStep({ text, onDone }: CsvDoneStepProps) {
  return (
    <>
      <EmptyState text={text} />
      <div className={styles.pad}>
        <PrimaryButton text="Done" onClick={onDone} className={styles.wide} />
      </div>
    </>
  );
}
