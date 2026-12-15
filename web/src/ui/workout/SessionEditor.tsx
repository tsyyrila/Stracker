import { useState } from 'react';
import { api } from '../../db/client';
import type { SetEntry, WeightUnit } from '../../db/types';
import type { SessionDetail } from '../../repo/sessions';
import { Icon } from '../common/Icon';
import { SearchPicker } from '../common/SearchPicker';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { act } from './actions';
import { ExerciseBlock } from './ExerciseBlock';
import { NotesField } from './NotesField';
import styles from './SessionEditor.module.css';

interface SessionEditorProps {
  detail: SessionDetail;
  unit: WeightUnit;
  /** Exercise id -> "Last:" sets. */
  previous?: Record<number, SetEntry[]>;
  /** The active workout: finished exercises fold and light up. */
  live?: boolean;
}

/** Editor for a session's exercises, sets and notes; every change is written at once. Used for the active workout and for past sessions in History. */
export function SessionEditor({ detail, unit, previous = {}, live = false }: SessionEditorProps) {
  const library = useLiveQuery(['exercise'], () => api.library.listExercises(), []);
  const items = (library ?? []).map((e) => ({ id: e.id, label: e.name }));
  const [adding, setAdding] = useState(false);
  const [replacing, setReplacing] = useState<number | null>(null);

  return (
    <>
      {detail.exercises.map((exercise, i) => (
        <ExerciseBlock
          key={exercise.id}
          exercise={exercise}
          unit={unit}
          previous={previous[exercise.exerciseId]}
          first={i === 0}
          last={i === detail.exercises.length - 1}
          onReplace={() => setReplacing(exercise.id)}
          live={live}
        />
      ))}

      <button type="button" className={styles.add} onClick={() => setAdding(true)}>
        <Icon name="plus" size={18} /> Add exercise
      </button>

      <NotesField value={detail.session.notes} onChange={(text) => act(api.sessions.setNotes(detail.session.id, text))} />

      <SearchPicker
        open={adding}
        title="Add exercise"
        items={items}
        onClose={() => setAdding(false)}
        onPick={(id) => {
          setAdding(false);
          act(api.sessions.addExercise(detail.session.id, id));
        }}
      />
      <SearchPicker
        open={replacing !== null}
        title="Replace exercise"
        items={items}
        onClose={() => setReplacing(null)}
        onPick={(id) => {
          const target = replacing;
          setReplacing(null);
          if (target !== null) act(api.sessions.replaceExercise(target, id));
        }}
      />
    </>
  );
}
