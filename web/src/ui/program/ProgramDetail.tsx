import { useState } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { back, navigate } from '../../router';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { LogChip } from '../common/LogChip';
import { QuietButton } from '../common/QuietButton';
import { RuleBlock } from '../common/RuleBlock';
import { TextPrompt } from '../common/TextPrompt';
import { attempt } from '../common/toast';
import { TopAction } from '../common/TopAction';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { RestartSheet } from '../workout/RestartSheet';
import { UpdateOneRmsSheet } from '../workout/UpdateOneRmsSheet';
import { BlockPlannedMuscles } from './BlockPlannedMuscles';
import { BlockWeeks } from './BlockWeeks';
import { MaxesPanel } from './MaxesPanel';
import { PlannedMuscles } from './PlannedMuscles';
import styles from './ProgramDetail.module.css';
import { ProgramNotes } from './ProgramNotes';
import { RotationSection } from './RotationSection';

interface ProgramDetailProps {
  id: number;
}

/** One program: name and active state, then the rotation or the block's maxes, notes and weeks, and planned sets. Key it by `id`. */
export function ProgramDetail({ id }: ProgramDetailProps) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [updatingOneRms, setUpdatingOneRms] = useState(false);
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

  async function remove() {
    setDeleting(false);
    const done = await attempt(() => api.programs.deleteProgram(id));
    if (done) back('/programs');
  }

  async function duplicate() {
    const copy = await attempt(() => api.programs.duplicateProgram(id));
    if (copy !== undefined) navigate(`/programs/program/${copy}`, { replace: true });
  }

  return (
    <div className="screen">
      <TopBar
        title={detail?.program.name ?? 'Program'}
        onBack={() => back('/programs')}
        actions={
          detail && (
            <>
              {isComplete && (
                <>
                  <TopAction icon="trend-up" label="Update 1RMs" onClick={() => setUpdatingOneRms(true)} />
                  <TopAction icon="restart" label="Restart" onClick={() => setRestarting(true)} />
                </>
              )}
              <TopAction icon="edit" label="Rename" onClick={() => setRenaming(true)} />
              <TopAction icon="copy" label="Duplicate" onClick={() => void duplicate()} />
              <TopAction icon="trash" label="Delete" onClick={() => setDeleting(true)} />
            </>
          )
        }
      />
      <div className="screen-body">
        {detail === null && <EmptyState text="Program not found" />}
        {detail && (
          <>
            <div className={styles.head}>
              <RuleBlock active={detail.program.active}>
                <div className={styles.title}>
                  <span className={styles.programName}>{detail.program.name}</span>
                  {detail.program.active ? (
                    <LogChip text="Active" selected onClick={() => {}} />
                  ) : (
                    <QuietButton text="Make active" onClick={() => void attempt(() => api.programs.setActive(id))} />
                  )}
                </div>
              </RuleBlock>
            </div>
            {isBlock ? (
              <>
                <MaxesPanel
                  programId={id}
                  maxes={detail.maxes}
                  trainingMaxPercent={detail.program.trainingMaxPercent}
                  unit={unit}
                />
                <ProgramNotes programId={id} value={detail.program.notes} />
                <BlockWeeks detail={detail} />
              </>
            ) : (
              <RotationSection detail={detail} />
            )}
            {isBlock ? <BlockPlannedMuscles detail={detail} /> : <PlannedMuscles planned={detail.planned} />}
          </>
        )}
      </div>

      <TextPrompt
        open={renaming}
        title="Rename program"
        label="Name"
        initial={detail?.program.name ?? ''}
        onConfirm={(name) => {
          setRenaming(false);
          void attempt(() => api.programs.renameProgram(id, name));
        }}
        onCancel={() => setRenaming(false)}
      />
      <RestartSheet open={restarting} onClose={() => setRestarting(false)} programId={id} />
      <UpdateOneRmsSheet open={updatingOneRms} onClose={() => setUpdatingOneRms(false)} programId={id} unit={unit} />
      <ConfirmDialog
        open={deleting}
        title="Delete program"
        text={
          isBlock
            ? 'The program, its weeks, days and maxes are deleted. History is kept.'
            : 'The program and its rotation are deleted. Templates and history are kept.'
        }
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </div>
  );
}
