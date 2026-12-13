import { createStore } from './useStore';

// main.tsx fills in `apply` once the service worker is registered.
export const pwaUpdate = createStore({ needed: false, apply: (): void => {} });
