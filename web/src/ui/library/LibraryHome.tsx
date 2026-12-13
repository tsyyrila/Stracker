import { useState } from 'react';
import { api } from '../../db/client';
import type { ExerciseType } from '../../db/types';
import { exerciseTypeLabel, guessExerciseType } from '../../domain/exerciseType';
import { back, navigate } from '../../router';
import { EmptyState } from '../common/EmptyState';
import { LogChip } from '../common/LogChip';
import { LogChipRow } from '../common/LogChipRow';
import { LogLabel } from '../common/LogLabel';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { TextPrompt } from '../common/TextPrompt';
import { attempt } from '../common/toast';
import { TopAction } from '../common/TopAction';
import { TopBar } from '../common/TopBar';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { TabRow } from '../program/TabRow';
import styles from './LibraryHome.module.css';

const EXERCISE_TYPES: ExerciseType[] = ['COMPOUND', 'ISOLATION'];

interface LibraryHomeProps {
  tab: number;
  onTabChange: (tab: number) => void;
  type: ExerciseType;
  onTypeChange: (type: ExerciseType) => void;
  showArchived: boolean;
  onShowArchivedChange: (showArchived: boolean) => void;
}

export function LibraryHome({
  tab, onTabChange, type, onTypeChange, showArchived, onShowArchivedChange,
}: LibraryHomeProps) {
  const snapshot = useLiveQuery(
    ['exercise', 'muscle_group', 'exercise_muscle'],
    () => api.library.getLibrarySnapshot(),
    [],
  );
  const [creating, setCreating] = useState(false);

  const exercises = (snapshot?.exercises ?? []).filter((e) => e.type === type && (showArchived || !e.archived));
  const muscles = (snapshot?.muscles ?? []).filter((m) => showArchived || !m.archived);

  const primaryNames = new Map<number, string[]>();
  const exerciseCounts = new Map<number, number>();
  for (const m of snapshot?.mappings ?? []) {
    exerciseCounts.set(m.muscleGroupId, (exerciseCounts.get(m.muscleGroupId) ?? 0) + 1);
    if (m.role === 'PRIMARY') primaryNames.set(m.exerciseId, [...(primaryNames.get(m.exerciseId) ?? []), m.muscleName]);
  }

  async function create(name: string) {
    setCreating(false);
    if (tab === 0) {
      const created = await attempt(() => api.library.createExercise(name));
      // The new exercise is typed from its name; follow it so the row is in view.
      if (created !== undefined) onTypeChange(guessExerciseType(name));
    } else {
      await attempt(() => api.library.createMuscle(name));
    }
  }

  return (
    <>
      <div className="screen">
        <TopBar
          title="Library"
          onBack={() => back()}
          actions={
            <TopAction
              icon="plus"
              label={tab === 0 ? 'New exercise' : 'New muscle'}
              onClick={() => setCreating(true)}
            />
          }
        />
        <TabRow tabs={['Exercises', 'Muscles']} selected={tab} onSelect={onTabChange} />
        <LogChipRow>
          {tab === 0 &&
            EXERCISE_TYPES.map((t) => (
              <LogChip key={t} text={exerciseTypeLabel(t)} selected={type === t} onClick={() => onTypeChange(t)} />
            ))}
          <LogChip text="Show archived" selected={showArchived} onClick={() => onShowArchivedChange(!showArchived)} />
        </LogChipRow>
        <div className="screen-body">
          {snapshot && tab === 0 && (
            <>
              {exercises.length === 0 && <EmptyState text="No exercises" />}
              {exercises.map((ex) => {
                const primary = primaryNames.get(ex.id);
                return (
                  <LogRow key={ex.id} onClick={() => navigate(`/library/exercise/${ex.id}`)}>
                    <span className={styles.text}>
                      <span>{ex.name}</span>
                      {ex.archived && <LogLabel text="Archived" />}
                    </span>
                    {primary && <MonoText className={styles.muscles} text={primary.join(', ')} />}
                  </LogRow>
                );
              })}
            </>
          )}
          {snapshot && tab !== 0 && (
            <>
              {muscles.length === 0 && <EmptyState text="No muscles" />}
              {muscles.map((m) => (
                <LogRow key={m.id} onClick={() => navigate(`/library/muscle/${m.id}`)}>
                  <span className={styles.text}>
                    <span>{m.name}</span>
                    {m.archived && <LogLabel text="Archived" />}
                  </span>
                  <MonoText className={styles.muscles} text={String(exerciseCounts.get(m.id) ?? 0)} />
                </LogRow>
              ))}
            </>
          )}
        </div>
      </div>
      <TextPrompt
        open={creating}
        title={tab === 0 ? 'New exercise' : 'New muscle'}
        label="Name"
        confirmLabel="Create"
        onConfirm={create}
        onCancel={() => setCreating(false)}
      />
    </>
  );
}
