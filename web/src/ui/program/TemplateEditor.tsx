import { useEffect, useState } from 'react';
import { api } from '../../db/client';
import { DEFAULT_SETTINGS } from '../../db/types';
import { exerciseTypeLabel } from '../../domain/exerciseType';
import { back, navigate } from '../../router';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { QuietButton } from '../common/QuietButton';
import { SearchPicker } from '../common/SearchPicker';
import { TextPrompt } from '../common/TextPrompt';
import { attempt, showToast } from '../common/toast';
import { TopAction } from '../common/TopAction';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useSettings } from '../hooks/useSettings';
import { ExerciseBlock } from './ExerciseBlock';
import { SortableList } from './SortableList';
import styles from './TemplateEditor.module.css';

interface TemplateEditorProps {
  id: number;
}

type Pick = { kind: 'add' } | { kind: 'replace'; templateExerciseId: number };

/** One template: its draggable exercises with their sets. Key it by `id`. */
export function TemplateEditor({ id }: TemplateEditorProps) {
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  const [pick, setPick] = useState<Pick | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const detail = useLiveQuery(
    ['workout_template', 'template_exercise', 'template_set', 'exercise', 'program', 'program_max'],
    () => api.templates.getTemplateDetail(id),
    [id],
  );
  const exercises = useLiveQuery(['exercise'], () => api.library.listExercises(), []);
  const unit = useSettings()?.unit ?? DEFAULT_SETTINGS.unit;
  const owned = detail?.template.programId != null;

  useEffect(() => {
    void attempt(() => api.templates.normalizeIsolation(id));
  }, [id]);

  const pickerItems = (exercises ?? []).map((e) => ({ id: e.id, label: e.name, sublabel: exerciseTypeLabel(e.type) }));

  function toggle(templateExerciseId: number) {
    const next = new Set(expanded);
    if (!next.delete(templateExerciseId)) next.add(templateExerciseId);
    setExpanded(next);
  }

  async function picked(exerciseId: number) {
    const current = pick;
    setPick(null);
    if (!current) return;
    if (current.kind === 'add') {
      const templateExerciseId = await attempt(() => api.templates.addExercise(id, exerciseId));
      if (templateExerciseId !== undefined) setExpanded((open) => new Set(open).add(templateExerciseId));
    } else {
      await attempt(() => api.templates.replaceExercise(current.templateExerciseId, exerciseId));
    }
  }

  async function duplicate() {
    const copy = await attempt(() => api.templates.duplicateTemplate(id));
    if (copy !== undefined) navigate(`/programs/template/${copy}`, { replace: true });
  }

  async function remove() {
    setRemoving(false);
    const result = await attempt(() => api.templates.removeTemplate(id));
    if (result === 'deleted') back('/programs');
    else if (result === 'archived') showToast('Used by workouts in history, so it was archived instead');
  }

  return (
    <div className="screen">
      <TopBar
        title={detail?.template.name ?? 'Template'}
        onBack={() => back('/programs')}
        actions={
          detail && (
            <>
              <TopAction icon="edit" label="Rename" onClick={() => setRenaming(true)} />
              {!owned && <TopAction icon="copy" label="Duplicate" onClick={() => void duplicate()} />}
              <TopAction icon="trash" label="Delete" onClick={() => setRemoving(true)} />
            </>
          )
        }
      />
      <div className="screen-body">
        {detail === null && <EmptyState text="Template not found" />}
        {detail && (
          <>
            {detail.template.archived && (
              <div className={styles.archived}>
                <span>Archived: hidden from pickers.</span>
                <button type="button" onClick={() => void attempt(() => api.templates.setTemplateArchived(id, false))}>
                  Restore
                </button>
              </div>
            )}
            {detail.exercises.length === 0 ? (
              <EmptyState text="No exercises yet." />
            ) : (
              <SortableList
                items={detail.exercises}
                getKey={(te) => te.templateExercise.id}
                onReorder={(ids) => void attempt(() => api.templates.reorderExercises(id, ids))}
                renderRow={(te) => (
                  <ExerciseBlock
                    te={te}
                    unit={unit}
                    trainingMaxPercent={detail.trainingMaxPercent}
                    expanded={expanded.has(te.templateExercise.id)}
                    onToggle={() => toggle(te.templateExercise.id)}
                    onReplace={() => setPick({ kind: 'replace', templateExerciseId: te.templateExercise.id })}
                    onRemove={() => void attempt(() => api.templates.removeExercise(te.templateExercise.id))}
                  />
                )}
              />
            )}
            <div className={styles.add}>
              <QuietButton text="Add exercise" onClick={() => setPick({ kind: 'add' })} />
            </div>
          </>
        )}
      </div>

      <SearchPicker
        open={pick !== null}
        title={pick?.kind === 'replace' ? 'Replace exercise' : 'Add exercise'}
        items={pickerItems}
        placeholder="Search exercises"
        onPick={(exerciseId) => void picked(exerciseId)}
        onClose={() => setPick(null)}
      />
      <TextPrompt
        open={renaming}
        title="Rename template"
        label="Name"
        initial={detail?.template.name ?? ''}
        onConfirm={(name) => {
          setRenaming(false);
          void attempt(() => api.templates.renameTemplate(id, name));
        }}
        onCancel={() => setRenaming(false)}
      />
      <ConfirmDialog
        open={removing}
        title="Delete template"
        text={
          owned
            ? 'The day is removed from its program. If a workout was started from it, it is archived instead.'
            : 'If a workout was started from this template it is archived instead. Otherwise it is deleted and removed from every program rotation.'
        }
        confirmLabel="Delete"
        danger
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(false)}
      />
    </div>
  );
}
