import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { entryKey, useRoute } from './router';

// The class every feature screen puts on the element that scrolls under its top bar (see theme.css).
const SCROLLER = '.screen-body';
const GIVE_UP_MS = 3000;
const USER_INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

// Scroll offset of each history entry, by the entry's key. A new entry has a new key, so only back and forward find one.
const offsets = new Map<number, number>();

const scrollerOf = (main: HTMLElement) => main.querySelector<HTMLElement>(SCROLLER);

/** Scrolls to `top` as soon as the content is tall enough (screens fill in after their data loads); returns a canceller. */
function scrollWhenTallEnough(main: HTMLElement, top: number): () => void {
  const apply = (): boolean => {
    const scroller = scrollerOf(main);
    if (!scroller || scroller.scrollHeight - scroller.clientHeight < top) return false;
    scroller.scrollTop = top;
    return true;
  };
  if (apply()) return () => {};

  const stop = () => {
    observer.disconnect();
    clearTimeout(timer);
    for (const type of USER_INPUT) main.removeEventListener(type, stop, true);
  };
  const observer = new MutationObserver(() => apply() && stop());
  const timer = setTimeout(stop, GIVE_UP_MS);
  observer.observe(main, { childList: true, subtree: true, characterData: true, attributes: true });
  // A user who starts scrolling or tapping has moved on; do not pull the page away.
  for (const type of USER_INPUT) main.addEventListener(type, stop, { capture: true, once: true });
  return stop;
}

/**
 * Keeps each history entry's scroll offset: a new screen opens at the top, and going back or forward to an entry
 * returns to where it was left, once its content is tall enough. `main` holds the screens.
 */
export function useScrollRestoration(main: RefObject<HTMLElement | null>): void {
  useRoute();
  const key = entryKey();
  const hash = location.hash;

  useEffect(() => {
    const el = main.current;
    if (!el) return;
    const onScroll = (e: Event) => {
      const current = entryKey();
      if (current !== undefined && e.target === scrollerOf(el)) offsets.set(current, (e.target as HTMLElement).scrollTop);
    };
    el.addEventListener('scroll', onScroll, true);
    return () => el.removeEventListener('scroll', onScroll, true);
  }, [main]);

  // Before paint, so a new screen never shows at the old screen's offset. A back also fires hashchange, which
  // re-renders with the same entry and must not start over.
  useLayoutEffect(() => {
    const el = main.current;
    if (!el) return;
    const saved = key === undefined ? undefined : offsets.get(key);
    if (saved) return scrollWhenTallEnough(el, saved);
    const scroller = scrollerOf(el);
    if (scroller) scroller.scrollTop = 0;
  }, [main, key, hash]);
}
