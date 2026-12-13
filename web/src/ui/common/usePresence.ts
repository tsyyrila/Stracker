import { useEffect, useState } from 'react';

/**
 * Keeps a dialog mounted for `durationMs` after `open` turns false so its exit animation can play.
 * Render nothing while `!mounted`; add the exit animation while `leaving`.
 */
export function usePresence(open: boolean, durationMs: number): { mounted: boolean; leaving: boolean } {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setMounted(false), durationMs);
    return () => clearTimeout(timer);
  }, [open, durationMs]);

  return { mounted: open || mounted, leaving: !open && mounted };
}
