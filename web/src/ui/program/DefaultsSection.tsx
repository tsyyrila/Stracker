import { Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Icon } from '../common/Icon';
import { LogRow } from '../common/LogRow';
import { PrimaryButton } from '../common/PrimaryButton';
import { Sheet } from '../common/Sheet';
import { SectionHeader } from '../stats/SectionHeader';
import styles from './DefaultsSection.module.css';

export interface DefaultItem {
  key: string;
  name: string;
  summary: ReactNode;
  /** Shown in place of the add action; the item cannot be added while set. */
  lockedLabel?: string;
}

interface DefaultsSectionProps {
  /** "Program templates". */
  title: string;
  /** "programs": where an added copy goes, as in "Your programs". */
  noun: string;
  addLabel: string;
  items: DefaultItem[];
  onAdd: (key: string) => void;
}

/**
 * The bundled templates under their own heading, collapsed on every visit; tapping one opens a sheet to add an
 * editable copy to the user's own list. The template itself never changes.
 */
export function DefaultsSection({ title, noun, addLabel, items, onAdd }: DefaultsSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [picked, setPicked] = useState<DefaultItem | null>(null);
  const [confirming, setConfirming] = useState(false);

  function pick(item: DefaultItem) {
    setPicked(item);
    setConfirming(true);
  }

  return (
    <>
      <SectionHeader text={title} />
      <LogRow onClick={() => setExpanded(!expanded)}>
        <span className={styles.main}>
          <span>
            {expanded ? 'Hide' : 'Show'} {items.length} templates
          </span>
          <span className={styles.sub}>Add one to get your own editable copy.</span>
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
          <span className={styles.sub}>
            A template: adding it puts an editable copy in Your {noun}. Changes to the copy leave the template as it is.
          </span>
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
