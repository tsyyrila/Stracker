import { useState } from 'react';
import { api } from '../../db/client';
import type { ExerciseType, MuscleRole } from '../../db/types';
import { exerciseTypeLabel } from '../../domain/exerciseType';
import { groupMuscles } from '../../domain/muscleRegions';
import { back } from '../../router';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { TextPrompt } from '../common/TextPrompt';
import { attempt, showToast } from '../common/toast';
import { TopBar } from '../common/TopBar';
import { useFlushOnHide } from '../common/useFlushOnHide';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './ExerciseDetail.module.css';

const EXERCISE_TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION'];

const ROLE_LABEL: Record<MuscleRole, string> = { PRIMARY: 'primary', SECONDARY: 'secondary' };

const nextRole =(role: MuscleRole | undefined): MuscleRole | null =>
  role === undefined ? 'PRIMARY' : role === 'PRIMARY' ? 'SECONDARY' : null;

interface ExerciseDetailProps {
  id: number;
}

export function ExerciseDetail({ id }: ExerciseDetailProps) {
  const snapshot = useLiveQuery(
    ['exercise', 'muscle_group', 'exercise_muscle'],
    () => api.library.getLibrarySnapshot(),
    [],
  );
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // The notes being typed; null while the field is not being edited, so it shows the saved text.
  const [draft, setDraft] = useState<string | null>(null);

  const exercise = snapshot?.exercises.find((e) => e.id === id);
  // Kept until the live query delivers the saved text, so neither the old notes nor a failed write's text is lost.
  if (draft !== null && exercise && draft === exercise.notes) setDraft(null);
  const roles = new Map(
    (snapshot?.mappings ?? []).filter((m) => m.exerciseId === id).map((m) => [m.muscleGroupId, m.role]),
  );
  const muscles = (snapshot?.muscles ?? []).filter((m) => !m.archived || roles.has(m.id));

  async function saveNotes() {
    if (exercise && draft !== null && draft !== exercise.notes) {
      await attempt(() => api.library.setExerciseNotes(id, draft));
    }
  }

  useFlushOnHide(() => {
    if (exercise && draft !== null && draft !== exercise.notes) {
      void attempt(() => api.library.setExerciseNotes(id, draft));
    }
  });

  async function remove() {
    setDeleting(false);
    const result = await attempt(() => api.library.removeExercise(id));
    if (result === 'deleted') back('/library');
    else if (result === 'archived') showToast('Used in history or saved workouts, so it was archived instead');
  }

  return (
    <>
      <div className="screen">
        <TopBar title={exercise?.name ?? 'Exercise'} onBack={() => back('/library')} />
        <div className="screen-body">
          {snapshot && !exercise && <EmptyState text="Exercise not found" />}
          {exercise && (
            <>
              {exercise.archived && <p className={styles.archived}>Archived: hidden from pickers</p>}

              <div className={styles.notes}>
                <textarea
                  className="text-input"
                  rows={3}
                  placeholder="Notes"
                  aria-label="Notes"
                  value={draft ?? exercise.notes}
                  onChange={(e) => setDraft(e.target.value)}
                  onFocus={() => setDraft(exercise.notes)}
                  onBlur={saveNotes}
                />
              </div>

              <div className={styles.label}>
                <LogLabel text="Type" />
              </div>
              <LogChipRow>
                {EXERCISE_TYPES.map((t) => (
                  <LogChip
                    key={t}
                    text={exerciseTypeLabel(t)}
                    selected={exercise.type === t}
                    onClick={() => attempt(() => api.library.setExerciseType(id, t))}
                  />
                ))}
              </LogChipRow>

              <div className={styles.musclesLabel}>
                <LogLabel text="Muscles" />
                <span className={styles.legend}>
                  <span className={styles.legendItem}>
                    <span className={`${styles.swatch} ${styles.swatchPrimary}`} />
                    primary
                  </span>
                  <span className={styles.legendItem}>
                    <span className={`${styles.swatch} ${styles.swatchSecondary}`} />
                    secondary
                  </span>
                </span>
              </div>
              {groupMuscles(muscles).map((group) => (
                <div key={group.label}>
                  <div className={styles.groupLabel}>
                    <LogLabel text={group.label} />
                  </div>
                  <div className={styles.muscles}>
                    {group.muscles.map((m) => {
                      const role = roles.get(m.id);
                      return (
                        <LogChip
                          key={m.id}
                          text={m.name}
                          ariaLabel={role ? `${m.name}, ${ROLE_LABEL[role]}` : m.name}
                          selected={role !== undefined}
                          tone={role === 'SECONDARY' ? 'tonal' : 'accent'}
                          onClick={() => attempt(() => api.library.setExerciseMuscleRole(id, m.id, nextRole(role)))}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className={styles.label}>
                <LogLabel text="Actions" />
              </div>
              <LogRow onClick={() => setRenaming(true)}>Rename</LogRow>
              <LogRow onClick={() => attempt(() => api.library.setExerciseArchived(id, !exercise.archived))}>
                {exercise.archived ? 'Restore' : 'Archive'}
              </LogRow>
              <LogRow className={styles.danger} divider={false} onClick={() => setDeleting(true)}>
                Delete
              </LogRow>
            </>
          )}
        </div>
      </div>
      <TextPrompt
        open={renaming}
        title="Rename exercise"
        label="Name"
        initial={exercise?.name ?? ''}
        onConfirm={(name) => {
          setRenaming(false);
          attempt(() => api.library.renameExercise(id, name));
        }}
        onCancel={() => setRenaming(false)}
      />
      <ConfirmDialog
        open={deleting}
        title="Delete exercise"
        text="If history or saved workouts use it, it is archived instead."
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </>
  );
}
