import { useEffect, useState } from 'react';
import { classNames } from './classNames';
import styles from './ToastHost.module.css';
import { dismissToast, useToast } from './toast';
import { usePresence } from './usePresence';

/** Transient message from `toast.ts`, shown above the bottom edge. Mounted once, by AppShell. */
export function ToastHost() {
  const message = useToast();
  const { mounted, leaving } = usePresence(message !== null, 120);
  // The text stays on screen while the toast fades out.
  const [shown, setShown] = useState(message);
  if (message !== null && message !== shown) setShown(message);

  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(dismissToast, 4000);
    return () => clearTimeout(timer);
  }, [message]);

  if (!mounted) return null;
  return (
    <div className={classNames(styles.toast, leaving && styles.leaving)} role="status">
      {shown}
    </div>
  );
}
