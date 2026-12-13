import { Icon } from '../common/Icon';
import { MonoText } from '../common/MonoText';
import { RowIconButton } from './RowIconButton';
import styles from './WeekSection.module.css';

export type WeekDialog = 'rename' | 'menu' | 'remove' | 'adjust';

interface WeekHeaderProps {
  title: string;
  dayCount: number;
  containsNext: boolean;
  open: boolean;
  onToggle: () => void;
  onAddDay: () => void;
  onOpenDialog: (dialog: WeekDialog) => void;
}

/** The week's collapsible title line with its rename, add day, more and remove buttons. */
export function WeekHeader({ title, dayCount, containsNext, open, onToggle, onAddDay, onOpenDialog }: WeekHeaderProps) {
  return (
    <div className={styles.head}>
      <button type="button" className={styles.title} aria-expanded={open} onClick={onToggle}>
        <Icon name={open ? 'chevron-down' : 'chevron-right'} size={20} />
        <span className={styles.name}>{title}</span>
        <MonoText className={styles.count} text={`${dayCount} ${dayCount === 1 ? 'day' : 'days'}`} />
        {containsNext && <span className={styles.here}>Next</span>}
      </button>
      <RowIconButton label={`Rename ${title}`} onClick={() => onOpenDialog('rename')}>
        <Icon name="edit" size={18} />
      </RowIconButton>
      <RowIconButton label={`Add day to ${title}`} onClick={onAddDay}>
        <Icon name="plus" size={20} />
      </RowIconButton>
      <RowIconButton label={`More for ${title}`} onClick={() => onOpenDialog('menu')}>
        <Icon name="more" size={20} />
      </RowIconButton>
      <RowIconButton label={`Remove ${title}`} onClick={() => onOpenDialog('remove')}>
        <Icon name="trash" size={18} />
      </RowIconButton>
    </div>
  );
}
