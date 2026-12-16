import { api } from '../../db/client';
import { navigate } from '../../router';
import { MonoText } from '../common/MonoText';
import { attempt } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { DefaultsSection } from './DefaultsSection';

async function add(key: string) {
  const id = await attempt(() => api.workoutLibrary.addWorkoutFromLibrary(key));
  if (id !== undefined) navigate(`/programs/template/${id}`);
}

/** The bundled workouts; they never live in the database until added. */
export function DefaultWorkouts() {
  const items = useLiveQuery([], () => api.workoutLibrary.listLibraryWorkouts(), []);
  return (
    <DefaultsSection
      title="Workout templates"
      noun="workouts"
      addLabel="Add a copy to my workouts"
      items={(items ?? []).map((w) => ({
        key: w.key,
        name: w.name,
        summary: (
          <>
            <MonoText text={String(w.exerciseCount)} /> exercise{w.exerciseCount === 1 ? '' : 's'} · <MonoText text={String(w.setCount)} /> set
            {w.setCount === 1 ? '' : 's'}
          </>
        ),
      }))}
      onAdd={(key) => void add(key)}
    />
  );
}
