import { useRef, useState } from 'react';
import { api } from '../../db/client';
import { LogLabel } from '../common/LogLabel';
import { attempt } from '../common/toast';
import { useFlushOnHide } from '../common/useFlushOnHide';
import styles from './ProgramNotes.module.css';

interface ProgramNotesProps {
  programId: number;
  value: string;
}

/** Free text about the program (source, rules for the odd weeks). Keeps its own text while focused and writes on blur. */
export function ProgramNotes({ programId, value }: ProgramNotesProps) {
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  const [seenValue, setSeenValue] = useState(value);
  // Typed text not yet written. A ref, so the unmount flush sees it even if its state update never rendered.
  const pending = useRef<string | null>(null);

  if (value !== seenValue) {
    setSeenValue(value);
    if (!focused) setText(value);
  }

  function commit() {
    const edited = pending.current;
    pending.current = null;
    if (edited !== null && edited !== value) void attempt(() => api.programs.setProgramNotes(programId, edited));
  }

  useFlushOnHide(commit);

  return (
    <>
      <div className={styles.label}>
        <LogLabel text="Notes" />
      </div>
      <textarea
        className={`text-input ${styles.notes}`}
        rows={3}
        placeholder="Notes"
        aria-label="Program notes"
        value={text}
        onChange={(e) => {
          pending.current = e.target.value;
          setText(e.target.value);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
      />
    </>
  );
}
