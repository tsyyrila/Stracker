import { useState } from 'react';
import { api } from '../../db/client';
import type { ProgramDetail } from '../../repo/programs';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { attempt } from '../common/toast';
import styles from './BlockWeeks.module.css';
import { WeekSection } from './WeekSection';

interface BlockWeeksProps {
  detail: ProgramDetail;
}

/** The weeks of a block as collapsible sections; the week holding the next workout starts open. Key it by program. */
export function BlockWeeks({ detail }: BlockWeeksProps) {
  const { program, slots, weeks } = detail;
  const [open, setOpen] = useState<ReadonlySet<number>>(() => {
    const current = slots[program.nextPosition]?.week ?? weeks[0]?.week;
    return new Set(current === undefined ? [] : [current]);
  });

  function toggle(week: number) {
    const next = new Set(open);
    if (!next.delete(week)) next.add(week);
    setOpen(next);
  }

  async function addWeek() {
    const week = await attempt(() => api.programs.addWeek(program.id));
    if (week !== undefined) setOpen((current) => new Set(current).add(week));
  }

  return (
    <>
      <div className={styles.section}>
        <LogLabel text="Weeks" />
        <button type="button" className={styles.add} onClick={() => void addWeek()}>
          <Icon name="plus" size={18} /> Add week
        </button>
      </div>
      {weeks.map((week) => (
        <WeekSection
          key={week.week}
          programId={program.id}
          week={week}
          slots={slots}
          nextPosition={program.nextPosition}
          open={open.has(week.week)}
          onToggle={() => toggle(week.week)}
        />
      ))}
    </>
  );
}
