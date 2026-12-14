import { useState } from 'react';
import { api } from '../../db/client';
import type { ProgramDetail } from '../../repo/programs';
import { EmptyState } from '../common/EmptyState';
import { Icon } from '../common/Icon';
import { LogLabel } from '../common/LogLabel';
import { SearchPicker } from '../common/SearchPicker';
import { attempt } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './ProgramDetail.module.css';
import { SlotRow } from './SlotRow';
import { SortableList } from './SortableList';

interface RotationSectionProps {
  detail: ProgramDetail;
}

/** The draggable rotation of a program and the picker that adds shared templates to it. */
export function RotationSection({ detail }: RotationSectionProps) {
  const id = detail.program.id;
  const [adding, setAdding] = useState(false);
  const templates = useLiveQuery(
    ['workout_template', 'template_exercise', 'template_set'],
    () => api.templates.listTemplateSummaries(),
    [],
  );

  const pickable = (templates ?? []).map((t) => {
    const positions = detail.slots.filter((s) => s.templateId === t.id).map((s) => s.position + 1);
    const where = positions.length ? `slot ${positions.join(', ')}` : 'not in training cycle';
    return { id: t.id, label: t.name, sublabel: `${t.exerciseCount} exercises · ${t.setCount} sets · ${where}` };
  });

  return (
    <>
      <div className={styles.section}>
        <LogLabel text="Training cycle" />
        <button type="button" className={styles.add} onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} /> Add workout
        </button>
      </div>
      {detail.slots.length === 0 ? (
        <EmptyState text="Add workouts to build the training cycle." />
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
      <SearchPicker
        open={adding}
        title="Add workout"
        items={pickable}
        placeholder="Search workouts"
        onPick={(templateId) => {
          setAdding(false);
          void attempt(() => api.programs.addSlot(id, templateId));
        }}
        onClose={() => setAdding(false)}
      />
    </>
  );
}
