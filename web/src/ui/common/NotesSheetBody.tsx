import { useState } from 'react';
import { PrimaryButton } from './PrimaryButton';
import { QuietButton } from './QuietButton';
import styles from './NotesSheetBody.module.css';
import { attempt } from './toast';

interface NotesSheetBodyProps {
  value: string;
  onSave: (text: string) => Promise<unknown>;
  onClose: () => void;
}

/** Inside a tall Sheet: the notes to read, or a textarea filling the sheet while editing. Empty notes open in edit. */
export function NotesSheetBody({ value, onSave, onClose }: NotesSheetBodyProps) {
  const [saved, setSaved] = useState(value);
  const [editing, setEditing] = useState(value === '');
  const [draft, setDraft] = useState(value);

  async function save() {
    const done = await attempt(async () => {
      await onSave(draft);
      return true;
    });
    if (!done) return;
    setSaved(draft.trim());
    if (draft.trim() === '') onClose();
    else setEditing(false);
  }

  function cancel() {
    if (saved === '') onClose();
    else {
      setDraft(saved);
      setEditing(false);
    }
  }

  return editing ? (
    <div className={styles.body}>
      <textarea
        className={`text-input ${styles.editor}`}
        autoFocus
        aria-label="Notes"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className={styles.actions}>
        <QuietButton text="Cancel" onClick={cancel} />
        <PrimaryButton text="Save" onClick={() => void save()} />
      </div>
    </div>
  ) : (
    <div className={styles.body}>
      <div className={styles.reader}>{saved}</div>
      <div className={styles.actions}>
        <QuietButton text="Close" onClick={onClose} />
        <PrimaryButton text="Edit" onClick={() => setEditing(true)} />
      </div>
    </div>
  );
}
