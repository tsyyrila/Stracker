import { useEffect, useState } from 'react';
import styles from './App.module.css';
import { ready } from './db/client';
import { AppShell } from './ui/common/AppShell';
import './ui/common/theme.css';

type DbState = { status: 'loading' } | { status: 'ready' } | { status: 'failed'; error: unknown };

function describe(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  return `This browser cannot store data offline. Use Safari 16.4+ or Chrome. (${detail})`;
}

export function App() {
  const [db, setDb] = useState<DbState>({ status: 'loading' });

  useEffect(() => {
    ready.then(
      () => setDb({ status: 'ready' }),
      (error: unknown) => setDb({ status: 'failed', error }),
    );
  }, []);

  if (db.status === 'loading') {
    return (
      <div role="status" className={styles.status}>
        Loading…
      </div>
    );
  }
  if (db.status === 'failed') {
    return (
      <div role="alert" className={`${styles.status} ${styles.error}`}>
        {describe(db.error)}
      </div>
    );
  }
  return <AppShell />;
}
