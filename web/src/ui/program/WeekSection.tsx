import { useState } from 'react';
import { api } from '../../db/client';
import type { ProgramSlotDetail, ProgramWeekDetail } from '../../repo/programs';
import { attempt } from '../common/toast';
import { DayRow } from './DayRow';
import { SortableList } from './SortableList';
import { WeekDialogs } from './WeekDialogs';
import { type WeekDialog, WeekHeader } from './WeekHeader';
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
  const [dialog, setDialog] = useState<WeekDialog | null>(null);
  const days = slots.filter((s) => s.week === week.week);

  async function addDay() {
    if (!open) onToggle();
    await attempt(() => api.programs.addDay(programId, week.week));
  }

  return (
    <section>
      <WeekHeader
        title={week.title}
        dayCount={days.length}
        containsNext={days.some((s) => s.position === nextPosition)}
        open={open}
        onToggle={onToggle}
        onAddDay={() => void addDay()}
        onOpenDialog={setDialog}
      />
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
      <WeekDialogs programId={programId} week={week} open={dialog} onOpen={setDialog} onClose={() => setDialog(null)} />
    </section>
  );
}
