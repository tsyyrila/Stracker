import { useSyncExternalStore } from 'react';

export interface Route {
  path: string;
  segments: string[];
  query: URLSearchParams;
}

function parse(): Route {
  const raw = location.hash.replace(/^#/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = '/' + pathPart.split('/').filter(Boolean).join('/');
  return {
    path,
    segments: path.split('/').filter(Boolean).map(decodeURIComponent),
    query: new URLSearchParams(queryPart),
  };
}

// useSyncExternalStore needs a stable snapshot between changes, so the parsed route is cached.
let current = parse();
const listeners = new Set<() => void>();

// history.state.idx counts in-app entries so back() knows whether history.back() stays inside the app.
// history.state.key tells entries apart: a replaced or newly pushed entry never shares one with an earlier entry,
// so state kept per entry (scroll offsets) cannot land on another screen. Time-based, so it is unique across loads.
let lastKey = Date.now();
if (typeof history.state?.idx !== 'number') history.replaceState({ idx: 0, key: ++lastKey }, '');

export function entryKey(): number | undefined {
  return history.state?.key;
}

function sync(): void {
  current = parse();
  listeners.forEach((listener) => listener());
}
window.addEventListener('popstate', sync);
window.addEventListener('hashchange', sync);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => current);
}

// iOS does not blur a focused field when its screen goes away; blurring first runs the fields' commit-on-blur.
function blurActive(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export function navigate(path: string, opts: { replace?: boolean } = {}): void {
  blurActive();
  const idx: number = history.state?.idx ?? 0;
  const url = '#' + (path.startsWith('/') ? path : '/' + path);
  if (opts.replace) history.replaceState({ idx, key: ++lastKey }, '', url);
  else history.pushState({ idx: idx + 1, key: ++lastKey }, '', url);
  sync();
}

export function back(fallback?: string): void {
  blurActive();
  if ((history.state?.idx ?? 0) > 0) history.back();
  else navigate(fallback ?? '/workout', { replace: true });
}
