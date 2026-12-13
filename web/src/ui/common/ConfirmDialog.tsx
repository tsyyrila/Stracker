import { classNames } from './classNames';
import styles from './Dialog.module.css';
import { useEscapeKey } from './useEscapeKey';
import { usePresence } from './usePresence';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  text?: string;
  confirmLabel?: string;
  /** Colours the confirm button as destructive. */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Modal confirmation. Closes on Cancel, backdrop tap and Escape; the parent closes it after `onConfirm`. */
export function ConfirmDialog({
  open, title, text, confirmLabel = 'OK', danger = false, onConfirm, onCancel,
}: ConfirmDialogProps) {
  const { mounted, leaving } = usePresence(open, 120);
  useEscapeKey(open, onCancel);

  if (!mounted) return null;
  return (
    <div
      className={classNames(styles.scrim, leaving && styles.leaving)}
      inert={leaving}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className={styles.dialog} role="alertdialog" aria-modal="true" aria-label={title}>
        <h2 className={styles.title}>{title}</h2>
        {text && <p className={styles.text}>{text}</p>}
        <div className={styles.buttons}>
          <button type="button" onClick={onCancel}>Cancel</button>
          <button type="button" className={classNames(styles.confirm, danger && styles.danger)} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
