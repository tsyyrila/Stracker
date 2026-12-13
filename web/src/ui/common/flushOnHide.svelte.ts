/**
 * Calls `flush` when the page is hidden or unloaded and when the calling component is destroyed, so a focused
 * field that never gets a blur (iOS tab switch, Back, app switch) still commits. Call during component init.
 * `flush` must be safe to run more than once.
 */
export function flushOnHide(flush: () => void): void {
  $effect(() => {
    const hidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
      // The parent's state may already be gone while it is being torn down; a failed flush must not break that.
      try {
        flush();
      } catch (e) {
        console.error(e);
      }
    };
  });
}
