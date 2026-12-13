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
  return (
    <DefaultsSection
      title="Default programs"
      addLabel="Add to my programs"
      items={(items ?? []).map((p) => ({
        key: p.key,
        name: p.name,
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
