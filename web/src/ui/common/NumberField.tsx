import { useRef, useState } from 'react';
import { classNames } from './classNames';
import { Icon } from './Icon';
import styles from './NumberField.module.css';
import { useFlushOnHide } from './useFlushOnHide';

interface NumberFieldProps {
  /** Display text. */
  value: string;
  /**
   * Called with the typed text on blur and Enter, and with the new text on every step press; the parent parses it.
   * Return `false` to reject: the field then shows `value` again.
   */
  onChange: (text: string) => void | boolean;
  /** Every keystroke. */
  onInput?: (text: string) => void;
  /** Shows - / + buttons that step by this amount, in display units. */
  step?: number;
  min?: number;
  /** Max decimals when stepping. Default 2. */
  decimals?: number;
  placeholder?: string;
  /** aria-label. */
  label?: string;
  inputMode?: 'decimal' | 'numeric';
  className?: string;
}

/**
 * Mono numeric input with optional - / + step buttons. Keeps its own text while focused, so updates to `value`
 * never overwrite typing. A pending edit is also committed when the field unmounts or the page is hidden, since
 * iOS does not blur a field in those cases.
 */
export function NumberField({
  value, onChange, onInput, step, min, decimals = 2, placeholder = '', label, inputMode = 'decimal', className,
}: NumberFieldProps) {
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  const [seenValue, setSeenValue] = useState(value);
  // Typed text not yet committed. A ref, so the unmount flush sees it even if its state update never rendered.
  const pending = useRef<string | null>(null);

  if (value !== seenValue) {
    setSeenValue(value);
    if (!focused) setText(value);
  }

  function commit() {
    const edited = pending.current;
    pending.current = null;
    if (edited === null || edited === value) {
      setText(value);
      return;
    }
    if (onChange(edited) === false) setText(value);
  }

  useFlushOnHide(() => {
    const edited = pending.current;
    if (edited === null || edited === value) return;
    pending.current = null;
    onChange(edited);
  });

  function bump(direction: 1 | -1) {
    const current = Number.parseFloat(text.replace(',', '.'));
    let next = (Number.isFinite(current) ? current : 0) + direction * (step ?? 0);
    if (min !== undefined) next = Math.max(min, next);
    const nextText = String(Number(next.toFixed(decimals)));
    pending.current = null;
    setText(nextText);
    onChange(nextText);
  }

  return (
    <div className={classNames(styles.field, className)}>
      {step && (
        <button type="button" className={styles.step} aria-label="Decrease" tabIndex={-1} onClick={() => bump(-1)}>
          <Icon name="minus" size={18} />
        </button>
      )}
      <input
        className="mono"
        type="text"
        inputMode={inputMode}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        enterKeyHint="done"
        value={text}
        onChange={(e) => {
          pending.current = e.target.value;
          setText(e.target.value);
          onInput?.(e.target.value);
        }}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      {step && (
        <button type="button" className={styles.step} aria-label="Increase" tabIndex={-1} onClick={() => bump(1)}>
          <Icon name="plus" size={18} />
        </button>
      )}
    </div>
  );
}
