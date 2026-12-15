import { Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Icon } from '../common/Icon';
import { LogRow } from '../common/LogRow';
import { PrimaryButton } from '../common/PrimaryButton';
import { Sheet } from '../common/Sheet';
import styles from './DefaultsSection.module.css';

export interface DefaultItem {
  key: string;
  name: string;
  summary: ReactNode;
  /** Shown in place of the add action; the item cannot be added while set. */
  lockedLabel?: string;
}

interface DefaultsSectionProps {
  title: string;
  addLabel: string;
  items: DefaultItem[];
  onAdd: (key: string) => void;
}

/** A collapsed list of bundled items; tapping one opens a sheet to add an editable copy. Collapsed on every visit. */
export function DefaultsSection({ title, addLabel, items, onAdd }: DefaultsSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [picked, setPicked] = useState<DefaultItem | null>(null);
  const [confirming, setConfirming] = useState(false);

  function pick(item: DefaultItem) {
    setPicked(item);
    setConfirming(true);
  }

  return (
    <>
      <LogRow onClick={() => setExpanded(!expanded)}>
        <span className={styles.title}>
          {title} ({items.length})
        </span>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} />
      </LogRow>
      {expanded &&
        items.map((item) => (
          <LogRow key={item.key} onClick={item.lockedLabel ? undefined : () => pick(item)}>
            <span className={`${styles.main} ${item.lockedLabel ? styles.locked : ''}`}>
              <span>{item.name}</span>
              <span className={styles.sub}>{item.summary}</span>
            </span>
            {item.lockedLabel ? (
              <span className={styles.lock}>
                <Lock size={14} aria-hidden /> {item.lockedLabel}
              </span>
            ) : (
              <Icon name="chevron-right" size={18} />
            )}
          </LogRow>
        ))}
      <Sheet open={confirming} title={picked?.name} onClose={() => setConfirming(false)}>
        <div className={styles.confirm}>
          <span className={styles.sub}>{picked?.summary}</span>
          <PrimaryButton
            text={addLabel}
            onClick={() => {
              setConfirming(false);
              if (picked) onAdd(picked.key);
            }}
          />
        </div>
      </Sheet>
    </>
  );
}
