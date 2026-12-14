import { api } from '../../db/client';
import type { ProgramSlotDetail } from '../../repo/programs';
import { navigate } from '../../router';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { MonoText } from '../common/MonoText';
import { RuleBlock } from '../common/RuleBlock';
import { attempt } from '../common/toast';
import { DragGrip } from './DragGrip';
import { RowIconButton } from './RowIconButton';
import styles from './SlotRow.module.css';

interface SlotRowProps {
  programId: number;
  slot: ProgramSlotDetail;
  index: number;
  /** The slot the next workout will use. */
  isNext: boolean;
}

/** One workout of a program's rotation: drag handle, tap-to-make-next area, edit and remove. */
export function SlotRow({ programId, slot, index, isNext }: SlotRowProps) {
  return (
    <RuleBlock active={isNext}>
      <div className={styles.slot}>
        <DragGrip />
        <button
          type="button"
          className={styles.main}
          onClick={() => void attempt(() => api.programs.setNextPosition(programId, index))}
        >
          <span className={styles.number}>
            <MonoText weight={700} color={isNext ? 'var(--accent)' : 'var(--on-surface-variant)'} text={String(index + 1)} />
          </span>
          <span className={styles.text}>
            <span className={styles.name}>
              {slot.templateName}
              {slot.templateArchived ? ' (archived)' : ''}
            </span>
            <span className={classNames(styles.note, isNext && styles.next)}>{isNext ? 'Next' : 'Tap to make next'}</span>
          </span>
        </button>
        <RowIconButton label="Edit workout" onClick={() => navigate(`/programs/template/${slot.templateId}`)}>
          <Icon name="edit" size={20} />
        </RowIconButton>
        <RowIconButton label="Remove from training cycle" onClick={() => void attempt(() => api.programs.removeSlot(slot.id))}>
          <Icon name="x" size={20} />
        </RowIconButton>
      </div>
    </RuleBlock>
  );
}
