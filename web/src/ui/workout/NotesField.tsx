import { useRef, useState } from 'react';
import { useFlushOnHide } from '../common/useFlushOnHide';
import styles from './NotesField.module.css';

interface NotesFieldProps {
  value: string;
  onChange: (text: string) => void;
}

/** Session notes. Keeps its own text while focused and writes on blur. */
export function NotesField({ value, onChange }: NotesFieldProps) {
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
    if (edited !== null && edited !== value) onChange(edited);
  }

  useFlushOnHide(commit);

  return (
    <textarea
      className={`text-input ${styles.notes}`}
      rows={3}
      placeholder="Notes"
      aria-label="Notes"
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
