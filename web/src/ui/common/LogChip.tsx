import { classNames } from './classNames';
import styles from './LogChip.module.css';

interface LogChipProps {
  text: string;
  selected?: boolean;
  /** Fill used when selected: the strong accent, or the paler container color. */
  tone?: 'accent' | 'tonal';
  /** Overrides the accessible name, for chips whose state is shown by color only. */
  ariaLabel?: string;
  onClick: () => void;
  className?: string;
}

/** Selectable chip: filled when selected, outlined otherwise. */
export function LogChip({ text, selected = false, tone = 'accent', ariaLabel, onClick, className }: LogChipProps) {
  const selectedStyle = tone === 'tonal' ? styles.tonal : styles.selected;
  return (
    <button
      type="button"
      className={classNames(styles.chip, selected && selectedStyle, className)}
      aria-pressed={selected}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {text}
    </button>
  );
}
