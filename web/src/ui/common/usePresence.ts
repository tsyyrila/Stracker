import { useEffect, useState } from 'react';

interface Presence {
  mounted: boolean;
  leaving: boolean;
  /** Increments on every closed-to-open transition; use as `key` so content starts fresh on each open. */
  openCount: number;
}

/**
 * Keeps a dialog mounted for `durationMs` after `open` turns false so its exit animation can play.
 * Render nothing while `!mounted`; add the exit animation while `leaving`.
 */
export function usePresence(open: boolean, durationMs: number): Presence {
  const [mounted, setMounted] = useState(open);
  const [wasOpen, setWasOpen] = useState(open);
  const [openCount, setOpenCount] = useState(open ? 1 : 0);
  if (open && !mounted) setMounted(true);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenCount(openCount + 1);
  }

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setMounted(false), durationMs);
    return () => clearTimeout(timer);
  }, [open, durationMs]);

  return { mounted: open || mounted, leaving: !open && mounted, openCount };
}
