import { useState } from 'react';
import { api } from '../../db/client';
import { back, navigate } from '../../router';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { TextPrompt } from '../common/TextPrompt';
import { attempt, showToast } from '../common/toast';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './MuscleDetail.module.css';

interface MuscleDetailProps {
  id: number;
}

export function MuscleDetail({ id }: MuscleDetailProps) {
  const snapshot = useLiveQuery(
    ['exercise', 'muscle_group', 'exercise_muscle'],
    () => api.library.getLibrarySnapshot(),
    [],
  );
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const muscle = snapshot?.muscles.find((m) => m.id === id);
  const roles = new Map(
    (snapshot?.mappings ?? []).filter((m) => m.muscleGroupId === id).map((m) => [m.exerciseId, m.role]),
  );
  const targeting = (snapshot?.exercises ?? [])
    .flatMap((exercise) => {
      const role = roles.get(exercise.id);
      return role ? [{ exercise, role }] : [];
    })
    .sort((a, b) =>
      a.role === b.role ? a.exercise.name.localeCompare(b.exercise.name) : a.role === 'PRIMARY' ? -1 : 1,
    );

  async function remove() {
    setDeleting(false);
    const result = await attempt(() => api.library.removeMuscle(id));
    if (result === 'deleted') back('/library');
    else if (result === 'archived') showToast('Mapped to exercises, so it was archived instead');
  }

  return (
    <>
      <div className="screen">
        <TopBar title={muscle?.name ?? 'Muscle'} onBack={() => back('/library')} />
        <div className="screen-body">
          {snapshot && !muscle && <EmptyState text="Muscle not found" />}
          {muscle && (
            <>
              {muscle.archived && <p className={styles.archived}>Archived: hidden from pickers</p>}

              <div className={styles.label}>
                <LogLabel text="Exercises targeting this muscle" />
              </div>
              {targeting.length === 0 && <EmptyState text="No exercises" />}
              {targeting.map((t) => (
                <LogRow key={t.exercise.id} onClick={() => navigate(`/library/exercise/${t.exercise.id}`)}>
                  <span className={styles.name}>
                    {t.exercise.name}
                    {t.exercise.archived ? ' (archived)' : ''}
                  </span>
                  <MonoText className={styles.role} text={t.role === 'PRIMARY' ? 'primary' : 'secondary'} />
                </LogRow>
              ))}

              <div className={styles.label}>
                <LogLabel text="Actions" />
              </div>
              <LogRow onClick={() => setRenaming(true)}>Rename</LogRow>
              <LogRow onClick={() => attempt(() => api.library.setMuscleArchived(id, !muscle.archived))}>
                {muscle.archived ? 'Restore' : 'Archive'}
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
        title="Rename muscle"
        label="Name"
        initial={muscle?.name ?? ''}
        onConfirm={(name) => {
          setRenaming(false);
          attempt(() => api.library.renameMuscle(id, name));
        }}
        onCancel={() => setRenaming(false)}
      />
      <ConfirmDialog
        open={deleting}
        title="Delete muscle"
        text="If exercises use it, it is archived instead."
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </>
  );
}
