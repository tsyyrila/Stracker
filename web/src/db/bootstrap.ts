import { migrate } from './migrations';
import { seed } from './seed';
import type { Db } from './sqlite';

/** Foreign keys on, schema migrated, starter library seeded on first creation. */
export function prepareDb(db: Db): void {
  db.run('PRAGMA foreign_keys = ON');
  db.tx(() => {
    if (migrate(db) === 0) seed(db);
  });
}
