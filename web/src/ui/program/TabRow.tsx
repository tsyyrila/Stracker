import { classNames } from '../common/classNames';
import styles from './TabRow.module.css';

interface TabRowProps {
  tabs: string[];
  selected: number;
  onSelect: (index: number) => void;
}

/** Underlined tab switcher. */
export function TabRow({ tabs, selected, onSelect }: TabRowProps) {
  return (
    <div className={styles.tabs} role="tablist">
      {tabs.map((label, i) => (
        <button
          key={label}
          type="button"
          role="tab"
          aria-selected={i === selected}
          className={classNames(styles.tab, i === selected && styles.selected)}
          onClick={() => onSelect(i)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
