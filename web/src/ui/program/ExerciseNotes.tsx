import { api } from '../../db/client';
import { ExpandableNotes } from '../common/ExpandableNotes';
import styles from './ExerciseNotes.module.css';

interface ExerciseNotesProps {
  templateExerciseId: number;
  value: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Instructions shown with the exercise in the workout: a preview once a note exists; the sheet opens from it or from the header's add-note button. */
export function ExerciseNotes({ templateExerciseId, value, open, onOpenChange }: ExerciseNotesProps) {
  const notes = (
    <ExpandableNotes
      value={value}
      title="Exercise notes"
      placeholder="Notes"
      previewLines={2}
      open={open}
      onOpenChange={onOpenChange}
      hidePreview={value === ''}
      onSave={(text) => api.templates.setExerciseNotes(templateExerciseId, text)}
    />
  );
  return value === '' ? notes : <div className={styles.notes}>{notes}</div>;
}
