import { useState } from 'react';
import { classNames } from './classNames';
import { Icon } from './Icon';
import styles from './ExpandableNotes.module.css';
import { NotesSheetBody } from './NotesSheetBody';
import { Sheet } from './Sheet';

interface ExpandableNotesProps {
  value: string;
  /** Names the field for assistive tech and titles the sheet. */
  title: string;
  placeholder: string;
  /** Lines of the text the preview shows before it is cut off. */
  previewLines?: number;
  onSave: (text: string) => Promise<unknown>;
}

/** Notes as a clamped preview; tapping it opens the whole text in a full-height sheet that can also edit it. */
export function ExpandableNotes({ value, title, placeholder, previewLines = 3, onSave }: ExpandableNotesProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className={styles.preview} aria-label={`${title}, open`} onClick={() => setOpen(true)}>
        <span className={classNames(styles.text, value === '' && styles.empty)} style={{ WebkitLineClamp: previewLines }}>
          {value === '' ? placeholder : value}
        </span>
        <Icon name="expand" size={16} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} tall>
        <NotesSheetBody value={value} onSave={onSave} onClose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
