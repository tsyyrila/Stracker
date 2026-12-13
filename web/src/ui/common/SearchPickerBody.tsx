import { useState, type ReactNode } from 'react';
import { EmptyState } from './EmptyState';
import { Icon } from './Icon';
import { LogRow } from './LogRow';
import type { PickerItem } from './SearchPicker';
import styles from './SearchPicker.module.css';

interface SearchPickerBodyProps {
  items: PickerItem[];
  onPick: (id: number) => void;
  placeholder: string;
  header?: ReactNode;
}

// Lives inside the Sheet, which mounts it only while open, so the query starts empty on every open.
export function SearchPickerBody({ items, onPick, placeholder, header }: SearchPickerBodyProps) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter((i) => i.label.toLowerCase().includes(q) || i.sublabel?.toLowerCase().includes(q))
    : items;

  return (
    <>
      {header}
      <div className={styles.search}>
        <Icon name="search" size={18} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
        />
      </div>
      {filtered.length === 0 ? (
        <EmptyState text="No matches" />
      ) : (
        filtered.map((item) => (
          <LogRow key={item.id} onClick={() => onPick(item.id)}>
            <span className={styles.text}>
              <span>{item.label}</span>
              {item.sublabel && <span className={styles.sub}>{item.sublabel}</span>}
            </span>
          </LogRow>
        ))
      )}
    </>
  );
}
