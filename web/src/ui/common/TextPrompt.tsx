import { useEffect, useRef, useState, type FormEvent } from 'react';
import { classNames } from './classNames';
import styles from './Dialog.module.css';
import { useEscapeKey } from './useEscapeKey';
import { usePresence } from './usePresence';

interface TextPromptProps {
  open: boolean;
  title: string;
  /** Placeholder and aria-label of the field. */
  label?: string;
  /** Text the field starts with each time the dialog opens. */
  initial?: string;
  confirmLabel?: string;
  /** Receives the trimmed text. Confirm is disabled while it would be empty. */
  onConfirm: (text: string) => void;
  onCancel: () => void;
}

const EXIT_MS = 120;

/** Dialog with one text field, focused and selected on open. Closes on Cancel, backdrop tap and Escape. */
export function TextPrompt({
  open, title, label = '', initial = '', confirmLabel = 'OK', onConfirm, onCancel,
}: TextPromptProps) {
  const { mounted, leaving, openCount } = usePresence(open, EXIT_MS);
  useEscapeKey(open, onCancel);

  if (!mounted) return null;
  return (
    <div
      className={classNames(styles.scrim, leaving && styles.leaving)}
      inert={leaving}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <PromptForm key={openCount} title={title} label={label} initial={initial} confirmLabel={confirmLabel} onConfirm={onConfirm} onCancel={onCancel} />
    </div>
  );
}

interface PromptFormProps extends Omit<TextPromptProps, 'open'> {
  label: string;
  initial: string;
  confirmLabel: string;
}

// Mounted only while the dialog is visible, so the text resets to `initial` on every open.
function PromptForm({ title, label, initial, confirmLabel, onConfirm, onCancel }: PromptFormProps) {
  const [text, setText] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  const valid = text.trim().length > 0;

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (valid) onConfirm(text.trim());
  }

  return (
    <form className={styles.dialog} aria-label={title} onSubmit={submit}>
      <h2 className={classNames(styles.title, styles.fieldTitle)}>{title}</h2>
      <input
        ref={input}
        className="text-input"
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={label}
        aria-label={label || title}
      />
      <div className={styles.buttons}>
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="submit" className={styles.confirm} disabled={!valid}>{confirmLabel}</button>
      </div>
    </form>
  );
}
