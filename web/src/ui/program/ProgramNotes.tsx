import { api } from '../../db/client';
import { ExpandableNotes } from '../common/ExpandableNotes';
import { LogLabel } from '../common/LogLabel';
import styles from './ProgramNotes.module.css';

interface ProgramNotesProps {
  programId: number;
  value: string;
}

/** Free text about the program (source, rules for the odd weeks): a preview that opens in a large sheet. */
export function ProgramNotes({ programId, value }: ProgramNotesProps) {
  return (
    <>
      <div className={styles.label}>
        <LogLabel text="Notes" />
      </div>
      <div className={styles.notes}>
        <ExpandableNotes
          value={value}
          title="Program notes"
          placeholder="Add notes"
          previewLines={4}
          onSave={(text) => api.programs.setProgramNotes(programId, text)}
        />
      </div>
    </>
  );
}
