import { useEffect, useRef } from 'react';

/**
 * Calls `flush` when the page is hidden or unloaded and when the calling component unmounts, so a focused
 * field that never gets a blur (iOS tab switch, Back, app switch) still commits. The latest `flush` is always
 * the one called. `flush` must be safe to run more than once.
 */
export function useFlushOnHide(flush: () => void): void {
  const latest = useRef(flush);
  useEffect(() => {
    latest.current = flush;
  });

  useEffect(() => {
    const run = () => latest.current();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') run();
    };
    window.addEventListener('pagehide', run);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', run);
      document.removeEventListener('visibilitychange', onVisibility);
      // The parent's state may already be gone while it is being torn down; a failed flush must not break that.
      try {
        run();
      } catch (e) {
        console.error(e);
      }
    };
  }, []);
}
