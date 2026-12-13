import { useState } from 'react';
import { api } from '../../db/client';
import type { ProgramDetail } from '../../repo/programs';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { PlannedMuscles } from './PlannedMuscles';

interface BlockPlannedMusclesProps {
  detail: ProgramDetail;
}

/** Planned sets per muscle for one week of a block; starts on the week of the next day. Key it by program. */
export function BlockPlannedMuscles({ detail }: BlockPlannedMusclesProps) {
  const { program, slots, weeks } = detail;
  const [picked, setPicked] = useState<number | null>(null);
  const fallback = slots[program.nextPosition]?.week ?? weeks[0]?.week;
  const week = picked !== null && weeks.some((w) => w.week === picked) ? picked : fallback;
  const planned = useLiveQuery(
    [
      'program_slot', 'program_week', 'workout_template', 'template_exercise', 'template_set', 'exercise',
      'exercise_muscle', 'muscle_group',
    ],
    () => (week === undefined ? Promise.resolve([]) : api.programs.getPlannedSetsForWeek(program.id, week)),
    [program.id, week],
  );

  return (
    <PlannedMuscles
      planned={planned ?? []}
      title="Planned sets per muscle, one week"
      selector={
        <LogChipRow>
          {weeks.map((w) => (
            <LogChip key={w.week} text={`Week ${w.week}`} selected={w.week === week} onClick={() => setPicked(w.week)} />
          ))}
        </LogChipRow>
      }
    />
  );
}
