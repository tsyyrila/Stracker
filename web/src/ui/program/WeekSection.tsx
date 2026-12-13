import { useState } from 'react';
import { api } from '../../db/client';
import type { ProgramSlotDetail, ProgramWeekDetail } from '../../repo/programs';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Icon } from '../common/Icon';
import { MonoText } from '../common/MonoText';
import { TextPrompt } from '../common/TextPrompt';
import { attempt } from '../common/toast';
import { LogRow } from '../common/LogRow';
import { Sheet } from '../common/Sheet';
import { AdjustPercentSheet } from './AdjustPercentSheet';
import { DayRow } from './DayRow';
import { RowIconButton } from './RowIconButton';
import { SortableList } from './SortableList';
import styles from './WeekSection.module.css';

interface WeekSectionProps {
  programId: number;
  week: ProgramWeekDetail;
  /** Every slot of the block; the marker and the drag order count over all of them. */
  slots: ProgramSlotDetail[];
  nextPosition: number;
  open: boolean;
  onToggle: () => void;
}

/** The slot ids of the whole block with this week's slots in `weekIds` order. */
function orderWithinWeek(slots: ProgramSlotDetail[], week: number, weekIds: number[]): number[] {
  const queue = [...weekIds];
  return slots.map((s) => (s.week === week ? (queue.shift() ?? s.id) : s.id));
}

/** One week of a block: a collapsible header with rename, add day and remove, and its draggable days. */
export function WeekSection({ programId, week, slots, nextPosition, open, onToggle }: WeekSectionProps) {
  const [renaming, setRenaming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const days = slots.filter((s) => s.week === week.week);
  const containsNext = days.some((s) => s.position === nextPosition);

  async function addDay() {
    if (!open) onToggle();
    await attempt(() => api.programs.addDay(programId, week.week));
  }

  async function copy() {
    setMenuOpen(false);
    await attempt(() => api.programs.copyWeek(programId, week.week));
  }

  return (
    <section>
      <div className={styles.head}>
        <button type="button" className={styles.title} aria-expanded={open} onClick={onToggle}>
          <Icon name={open ? 'chevron-down' : 'chevron-right'} size={20} />
          <span className={styles.name}>{week.title}</span>
          <MonoText className={styles.count} text={`${days.length} ${days.length === 1 ? 'day' : 'days'}`} />
          {containsNext && <span className={styles.here}>Next</span>}
        </button>
        <RowIconButton label={`Rename ${week.title}`} onClick={() => setRenaming(true)}>
          <Icon name="edit" size={18} />
        </RowIconButton>
        <RowIconButton label={`Add day to ${week.title}`} onClick={() => void addDay()}>
          <Icon name="plus" size={20} />
        </RowIconButton>
        <RowIconButton label={`More for ${week.title}`} onClick={() => setMenuOpen(true)}>
          <Icon name="more" size={20} />
        </RowIconButton>
        <RowIconButton label={`Remove ${week.title}`} onClick={() => setRemoving(true)}>
          <Icon name="trash" size={18} />
        </RowIconButton>
      </div>
      {open && days.length === 0 && <p className={styles.empty}>No days yet. Add one with +.</p>}
      {open && days.length > 0 && (
        <SortableList
          items={days}
          getKey={(slot) => slot.id}
          onReorder={(ids) => void attempt(() => api.programs.reorderSlots(programId, orderWithinWeek(slots, week.week, ids)))}
          renderRow={(slot) => (
            <DayRow programId={programId} slot={slot} slotIndex={slot.position} isNext={slot.position === nextPosition} />
          )}
        />
      )}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={week.title}>
        <LogRow onClick={() => void copy()}>Copy week</LogRow>
        <LogRow
          onClick={() => {
            setMenuOpen(false);
            setAdjusting(true);
          }}
        >
          Adjust %…
        </LogRow>
      </Sheet>
      <AdjustPercentSheet open={adjusting} onClose={() => setAdjusting(false)} programId={programId} week={week} />
      <TextPrompt
        open={renaming}
        title="Week title"
        label="Title"
        initial={week.title}
        onConfirm={(name) => {
          setRenaming(false);
          void attempt(() => api.programs.setWeekName(programId, week.week, name));
        }}
        onCancel={() => setRenaming(false)}
      />
      <ConfirmDialog
        open={removing}
        title={`Remove ${week.title}`}
        text="The week and its days are deleted, and later weeks move up."
        confirmLabel="Remove"
        danger
        onConfirm={() => {
          setRemoving(false);
          void attempt(() => api.programs.removeWeek(programId, week.week));
        }}
        onCancel={() => setRemoving(false)}
      />
    </section>
  );
}
