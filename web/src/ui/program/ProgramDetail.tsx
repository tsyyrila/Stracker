import { useState } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS, type WeightUnit } from '../../db/types';
import type { ProgramDetail as ProgramDetailData } from '../../repo/programs';
import { back, navigate } from '../../router';
import { EmptyState } from '../common/EmptyState';
import { LogChip } from '../common/LogChip';
import { QuietButton } from '../common/QuietButton';
import { RuleBlock } from '../common/RuleBlock';
import { attempt } from '../common/toast';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { BlockPlannedMuscles } from './BlockPlannedMuscles';
import { BlockWeeks } from './BlockWeeks';
import { MaxesPanel } from './MaxesPanel';
import { PlannedMuscles } from './PlannedMuscles';
import { ProgramDialogs } from './ProgramDialogs';
import styles from './ProgramDetail.module.css';
import { ProgramNotes } from './ProgramNotes';
import { type ProgramDialog, ProgramTopActions } from './ProgramTopActions';
import { RotationSection } from './RotationSection';

interface ProgramDetailProps {
  id: number;
}

/** One program: name and active state, then the rotation or the block's maxes, notes and weeks, and planned sets. Key it by `id`. */
export function ProgramDetail({ id }: ProgramDetailProps) {
  const [dialog, setDialog] = useState<ProgramDialog | null>(null);
  const detail = useLiveQuery(
    [
      'program', 'program_slot', 'program_week', 'program_max', 'workout_template', 'template_exercise',
      'template_set', 'exercise', 'exercise_muscle', 'muscle_group',
    ],
    () => api.programs.getProgramDetail(id),
    [id],
  );
  const unit = useSettings()?.unit ?? DEFAULT_SETTINGS.unit;
  const isBlock = detail?.program.kind === 'BLOCK';
  const isComplete = isBlock && detail.slots.length > 0 && detail.program.nextPosition >= detail.slots.length;

  async function duplicate() {
    const copy = await attempt(() => api.programs.duplicateProgram(id));
    if (copy !== undefined) navigate(`/programs/program/${copy}`, { replace: true });
  }

  return (
    <div className="screen">
      <TopBar
        title={detail?.program.name ?? 'Program'}
        onBack={() => back('/programs')}
        actions={detail && <ProgramTopActions isComplete={isComplete} onOpen={setDialog} onDuplicate={() => void duplicate()} />}
      />
      <div className="screen-body">
        {detail === null && <EmptyState text="Program not found" />}
        {detail && <ProgramBody detail={detail} unit={unit} />}
      </div>
      <ProgramDialogs
        id={id}
        name={detail?.program.name ?? ''}
        isBlock={isBlock}
        unit={unit}
        open={dialog}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}

interface ProgramBodyProps {
  detail: ProgramDetailData;
  unit: WeightUnit;
}

function ProgramBody({ detail, unit }: ProgramBodyProps) {
  const { program } = detail;
  const isBlock = program.kind === 'BLOCK';
  return (
    <>
      <div className={styles.head}>
        <RuleBlock active={program.active}>
          <div className={styles.title}>
            <span className={styles.programName}>{program.name}</span>
            {program.active ? (
              <LogChip text="Active" selected onClick={() => {}} />
            ) : (
              <QuietButton text="Make active" onClick={() => void attempt(() => api.programs.setActive(program.id))} />
            )}
          </div>
        </RuleBlock>
      </div>
      {isBlock ? (
        <>
          <MaxesPanel programId={program.id} maxes={detail.maxes} trainingMaxPercent={program.trainingMaxPercent} unit={unit} />
          <ProgramNotes programId={program.id} value={program.notes} />
          <BlockWeeks detail={detail} />
        </>
      ) : (
        <>
          <ProgramNotes programId={program.id} value={program.notes} />
          <RotationSection detail={detail} />
        </>
      )}
      {isBlock ? <BlockPlannedMuscles detail={detail} /> : <PlannedMuscles planned={detail.planned} />}
    </>
  );
}
