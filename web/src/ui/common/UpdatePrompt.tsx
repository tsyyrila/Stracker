import { useState } from 'react';
import { pwaUpdate } from '../hooks/pwaUpdate';
import { useStore } from '../hooks/useStore';
import styles from './UpdatePrompt.module.css';

/** Bar above the bottom nav shown when a new service worker is waiting. */
export function UpdatePrompt() {
  const update = useStore(pwaUpdate);
  const [dismissed, setDismissed] = useState(false);

  if (!update.needed || dismissed) return null;
  return (
    <div className={styles.bar} role="status">
      <span className={styles.text}>Update available</span>
      <button type="button" className={styles.reload} onClick={() => update.apply()}>Reload</button>
      <button type="button" className={styles.dismiss} aria-label="Dismiss" onClick={() => setDismissed(true)}>×</button>
    </div>
  );
}
