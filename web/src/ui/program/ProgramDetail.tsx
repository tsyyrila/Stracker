import { useState } from 'react';
import { api } from '../../db/client';
import { back } from '../../router';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { Icon } from '../common/Icon';
import { LogChip } from '../common/LogChip';
import { LogLabel } from '../common/LogLabel';
import { QuietButton } from '../common/QuietButton';
import { RuleBlock } from '../common/RuleBlock';
import { SearchPicker } from '../common/SearchPicker';
import { TextPrompt } from '../common/TextPrompt';
import { attempt } from '../common/toast';
import { TopAction } from '../common/TopAction';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { PlannedMuscles } from './PlannedMuscles';
import styles from './ProgramDetail.module.css';
import { SlotRow } from './SlotRow';
import { SortableList } from './SortableList';

interface ProgramDetailProps {
  id: number;
}

/** One program: name and active state, the draggable rotation and the planned sets per muscle. Key it by `id`. */
export function ProgramDetail({ id }: ProgramDetailProps) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [adding, setAdding] = useState(false);
  const detail = useLiveQuery(
    ['program', 'program_slot', 'workout_template', 'template_exercise', 'template_set', 'exercise_muscle', 'muscle_group'],
    () => api.programs.getProgramDetail(id),
    [id],
  );
  const templates = useLiveQuery(
    ['workout_template', 'template_exercise', 'template_set'],
    () => api.templates.listTemplateSummaries(),
    [],
  );

  const pickable = (templates ?? []).map((t) => {
    const positions = (detail?.slots ?? []).filter((s) => s.templateId === t.id).map((s) => s.position + 1);
    const where = positions.length ? `slot ${positions.join(', ')}` : 'not in rotation';
    return { id: t.id, label: t.name, sublabel: `${t.exerciseCount} exercises · ${t.setCount} sets · ${where}` };
  });

  async function remove() {
    setDeleting(false);
    const done = await attempt(() => api.programs.deleteProgram(id));
    if (done) back('/programs');
  }

  return (
    <div className="screen">
      <TopBar
        title={detail?.program.name ?? 'Program'}
        onBack={() => back('/programs')}
        actions={
          detail && (
            <>
              <TopAction icon="edit" label="Rename" onClick={() => setRenaming(true)} />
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

            <div className={styles.section}>
              <LogLabel text="Rotation" />
              <button type="button" className={styles.add} onClick={() => setAdding(true)}>
                <Icon name="plus" size={18} /> Add workout
              </button>
            </div>
            {detail.slots.length === 0 ? (
              <EmptyState text="Add templates to build the rotation." />
            ) : (
              <SortableList
                items={detail.slots}
                getKey={(slot) => slot.id}
                onReorder={(ids) => void attempt(() => api.programs.reorderSlots(id, ids))}
                renderRow={(slot, index) => (
                  <SlotRow programId={id} slot={slot} index={index} isNext={index === detail.program.nextPosition} />
                )}
              />
            )}
            <PlannedMuscles planned={detail.planned} />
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
      <ConfirmDialog
        open={deleting}
        title="Delete program"
        text="The program and its rotation are deleted. Templates and history are kept."
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
      <SearchPicker
        open={adding}
        title="Add workout"
        items={pickable}
        placeholder="Search templates"
        onPick={(templateId) => {
          setAdding(false);
          void attempt(() => api.programs.addSlot(id, templateId));
        }}
        onClose={() => setAdding(false)}
      />
    </div>
  );
}
