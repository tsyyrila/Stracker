import { Icon } from '../common/Icon';
import styles from './DragGrip.module.css';

/** The handle `SortableList` drags by. */
export function DragGrip() {
  return (
    <button type="button" className={styles.grip} data-grip aria-label="Drag to reorder">
      <Icon name="grip" size={20} />
    </button>
  );
}
