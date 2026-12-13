import { api } from '../../db/client';
import { ExpandableNotes } from '../common/ExpandableNotes';
import styles from './ExerciseNotes.module.css';

interface ExerciseNotesProps {
  templateExerciseId: number;
  value: string;
}

/** Instructions shown with the exercise in the workout: a preview that opens in a large sheet. */
export function ExerciseNotes({ templateExerciseId, value }: ExerciseNotesProps) {
  return (
    <div className={styles.notes}>
      <ExpandableNotes
        value={value}
        title="Exercise notes"
        placeholder="Notes"
        previewLines={2}
        onSave={(text) => api.templates.setExerciseNotes(templateExerciseId, text)}
      />
    </div>
  );
}
