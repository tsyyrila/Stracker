import { api } from '../../db/client';
import { navigate } from '../../router';
import { MonoText } from '../common/MonoText';
import { attempt } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { DefaultsSection } from './DefaultsSection';

async function add(key: string) {
  const id = await attempt(() => api.programLibrary.addFromLibrary(key));
  if (id !== undefined) navigate(`/programs/program/${id}`);
}

/** The bundled programs; they never live in the database until added. */
export function DefaultPrograms() {
  const items = useLiveQuery([], () => api.programLibrary.listLibraryPrograms(), []);
  const progress = useLiveQuery(['workout_session', 'session_exercise', 'set_entry', 'exercise', 'exercise_muscle', 'bodyweight_entry', 'sick_day'], () => api.progress.getProgress(), []);
  const level = progress?.level ?? 1;
  return (
    <DefaultsSection
      title="Program templates"
      noun="programs"
      addLabel="Add a copy to my programs"
      items={(items ?? []).map((p) => ({
        key: p.key,
        name: p.name,
        lockedLabel: p.minLevel > level ? `Level ${p.minLevel}` : undefined,
        summary:
          p.kind === 'ROTATION' ? (
            <>
              <MonoText text={String(p.dayCount)} /> workout{p.dayCount === 1 ? '' : 's'}
            </>
          ) : (
            <>
              <MonoText text={String(p.weekCount)} /> week{p.weekCount === 1 ? '' : 's'} · <MonoText text={String(p.dayCount)} /> day
              {p.dayCount === 1 ? '' : 's'}
            </>
          ),
      }))}
      onAdd={(key) => void add(key)}
    />
  );
}
