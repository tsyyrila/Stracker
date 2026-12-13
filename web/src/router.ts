import { writable, type Readable } from 'svelte/store';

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

const store = writable<Route>(parse());

// history.state.idx counts in-app entries so back() knows whether history.back() stays inside the app.
if (typeof history.state?.idx !== 'number') history.replaceState({ idx: 0 }, '');

const sync = () => store.set(parse());
window.addEventListener('popstate', sync);
window.addEventListener('hashchange', sync);

export const route: Readable<Route> = { subscribe: store.subscribe };

// iOS does not blur a focused field when its screen goes away; blurring first runs the fields' commit-on-blur.
function blurActive(): void {
  (document.activeElement as HTMLElement | null)?.blur();
}

export function navigate(path: string, opts: { replace?: boolean } = {}): void {
  blurActive();
  const idx: number = history.state?.idx ?? 0;
  const url = '#' + (path.startsWith('/') ? path : '/' + path);
  if (opts.replace) history.replaceState({ idx }, '', url);
  else history.pushState({ idx: idx + 1 }, '', url);
  sync();
}

export function back(fallback?: string): void {
  blurActive();
  if ((history.state?.idx ?? 0) > 0) history.back();
  else navigate(fallback ?? '/workout', { replace: true });
}
