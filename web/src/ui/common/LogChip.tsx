import { classNames } from './classNames';
import styles from './LogChip.module.css';

interface LogChipProps {
  text: string;
  selected?: boolean;
  onClick: () => void;
  className?: string;
}

/** Selectable chip: filled with the accent when selected, outlined otherwise. */
export function LogChip({ text, selected = false, onClick, className }: LogChipProps) {
  return (
    <button
      type="button"
      className={classNames(styles.chip, selected && styles.selected, className)}
      aria-pressed={selected}
      onClick={onClick}
    >
      {text}
    </button>
  );
}
