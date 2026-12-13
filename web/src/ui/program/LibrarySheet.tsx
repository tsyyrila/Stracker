import { api } from '../../db/client';
import { navigate } from '../../router';
import { LogRow } from '../common/LogRow';
import { MonoText } from '../common/MonoText';
import { Sheet } from '../common/Sheet';
import { attempt } from '../common/toast';
import { useLiveQuery } from '../hooks/useLiveQuery';
import styles from './LibrarySheet.module.css';

interface LibrarySheetProps {
  open: boolean;
  onClose: () => void;
}

/** Bundled programs; choosing one adds an editable copy and opens it. */
export function LibrarySheet({ open, onClose }: LibrarySheetProps) {
  const items = useLiveQuery([], () => api.programLibrary.listLibraryPrograms(), []);

  async function add(key: string) {
    onClose();
    const id = await attempt(() => api.programLibrary.addFromLibrary(key));
    if (id !== undefined) navigate(`/programs/program/${id}`);
  }

  return (
    <Sheet open={open} title="Add from library" onClose={onClose}>
      {(items ?? []).map((item) => (
        <LogRow key={item.key} onClick={() => void add(item.key)}>
          <span className={styles.main}>
            <span>{item.name}</span>
            <span className={styles.sub}>
              <MonoText text={String(item.weekCount)} /> week{item.weekCount === 1 ? '' : 's'} ·{' '}
              <MonoText text={String(item.dayCount)} /> day{item.dayCount === 1 ? '' : 's'}
            </span>
          </span>
        </LogRow>
      ))}
    </Sheet>
  );
}
