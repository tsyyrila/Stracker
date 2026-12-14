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
  /** Lets the parent open the sheet (e.g. from an add-note button); otherwise the preview opens it. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Renders only the sheet, no preview. */
  hidePreview?: boolean;
}

/** Notes as a clamped preview; tapping it opens the whole text in a full-height sheet that can also edit it. */
export function ExpandableNotes({ value, title, placeholder, previewLines = 3, onSave, open: openProp, onOpenChange, hidePreview = false }: ExpandableNotesProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;

  return (
    <>
      {!hidePreview && (
        <button type="button" className={styles.preview} aria-label={`${title}, open`} onClick={() => setOpen(true)}>
          <span className={classNames(styles.text, value === '' && styles.empty)} style={{ WebkitLineClamp: previewLines }}>
            {value === '' ? placeholder : value}
          </span>
          <Icon name="expand" size={16} />
        </button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={title} tall>
        <NotesSheetBody value={value} onSave={onSave} onClose={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
