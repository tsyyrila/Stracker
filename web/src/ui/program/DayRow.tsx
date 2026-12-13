import { api } from '../../db/client';
import type { ProgramSlotDetail } from '../../repo/programs';
import { navigate } from '../../router';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { MonoText } from '../common/MonoText';
import { RuleBlock } from '../common/RuleBlock';
import { attempt } from '../common/toast';
import styles from './DayRow.module.css';
import { DragGrip } from './DragGrip';
import { RowIconButton } from './RowIconButton';

interface DayRowProps {
  programId: number;
  slot: ProgramSlotDetail;
  /** Index among all the block's slots, which is what the marker counts. */
  slotIndex: number;
  /** The slot the next workout will use. */
  isNext: boolean;
}

/** One day of a block week: opens its template, can be made the next workout, removed or dragged within the week. */
export function DayRow({ programId, slot, slotIndex, isNext }: DayRowProps) {
  const name = slot.owned ? slot.dayName : `${slot.dayName} · ${slot.templateName}`;
  return (
    <RuleBlock active={isNext}>
      <div className={styles.day}>
        <DragGrip />
        <button type="button" className={styles.main} onClick={() => navigate(`/programs/template/${slot.templateId}`)}>
          <span className={styles.name}>
            {name}
            {slot.templateArchived ? ' (archived)' : ''}
          </span>
          <span className={classNames(styles.note, isNext && styles.next)}>
            <MonoText text={String(slot.exerciseCount)} /> exercise{slot.exerciseCount === 1 ? '' : 's'} ·{' '}
            <MonoText text={String(slot.setCount)} /> set{slot.setCount === 1 ? '' : 's'}
            {isNext ? ' · Next' : ''}
          </span>
        </button>
        {!isNext && (
          <button
            type="button"
            className={styles.makeNext}
            onClick={() => void attempt(() => api.programs.setNextPosition(programId, slotIndex))}
          >
            Make next
          </button>
        )}
        <RowIconButton label="Remove day" onClick={() => void attempt(() => api.programs.removeSlot(slot.id))}>
          <Icon name="x" size={20} />
        </RowIconButton>
      </div>
    </RuleBlock>
  );
}
