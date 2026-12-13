import { useRef, useState } from 'react';
import { api } from '../../db/client';
import { attempt } from '../common/toast';
import { useFlushOnHide } from '../common/useFlushOnHide';
import styles from './ExerciseNotes.module.css';

interface ExerciseNotesProps {
  templateExerciseId: number;
  value: string;
}

/** Instructions shown with the exercise in the workout. Keeps its own text while focused and writes on blur. */
export function ExerciseNotes({ templateExerciseId, value }: ExerciseNotesProps) {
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
    if (edited !== null && edited !== value) void attempt(() => api.templates.setExerciseNotes(templateExerciseId, edited));
  }

  useFlushOnHide(commit);

  return (
    <textarea
      className={`text-input ${styles.notes}`}
      rows={1}
      placeholder="Notes"
      aria-label="Exercise notes"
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
  );
}
