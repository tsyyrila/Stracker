import { useState } from 'react';
import { api } from '../../db/client';
import type { WeightUnit } from '../../db/types';
import type { ProgramSlotDetail } from '../../repo/programs';
import { navigate } from '../../router';
import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { MonoText } from '../common/MonoText';
import { RuleBlock } from '../common/RuleBlock';
import { attempt } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { previewSummary } from '../workout/format';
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

/** One day of a block week: a tap shows its exercises, the pencil opens its template; can be made next, removed or dragged. */
export function DayRow({ programId, slot, slotIndex, isNext }: DayRowProps) {
  const [open, setOpen] = useState(false);
  const unit = useSettings()?.unit ?? 'KG';
  const name = slot.owned ? slot.dayName : `${slot.dayName} · ${slot.templateName}`;
  return (
    <RuleBlock active={isNext}>
      <div className={styles.day}>
        <DragGrip />
        <button type="button" className={styles.main} aria-expanded={open} onClick={() => setOpen(!open)}>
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
        <RowIconButton label="Edit day" onClick={() => navigate(`/programs/template/${slot.templateId}`)}>
          <Icon name="edit" size={20} />
        </RowIconButton>
        <RowIconButton label="Remove day" onClick={() => void attempt(() => api.programs.removeSlot(slot.id))}>
          <Icon name="x" size={20} />
        </RowIconButton>
      </div>
      {open && <DaySummary templateId={slot.templateId} unit={unit} />}
    </RuleBlock>
  );
}

// Loaded only while open, so a long block doesn't query every day's sets up front.
function DaySummary({ templateId, unit }: { templateId: number; unit: WeightUnit }) {
  const preview = useLiveQuery(
    ['template_exercise', 'template_set', 'exercise', 'program', 'program_slot', 'program_max'],
    () => api.sessions.getTemplatePreview(templateId),
    [templateId],
  );
  if (!preview) return null;
  if (preview.length === 0) return <p className={styles.empty}>No exercises yet</p>;
  return (
    <ul className={styles.summary}>
      {preview.map((ex) => (
        <li key={ex.id} className={styles.exercise}>
          <span className={styles.exName}>{ex.name}</span>
          <MonoText text={previewSummary(ex, unit)} className={styles.sets} />
        </li>
      ))}
    </ul>
  );
}
