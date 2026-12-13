import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { pwaUpdate } from './ui/hooks/pwaUpdate';

const updateSW = registerSW({
  onNeedRefresh() {
    pwaUpdate.set({ ...pwaUpdate.get(), needed: true });
  },
});
pwaUpdate.set({ ...pwaUpdate.get(), apply: () => void updateSW(true) });

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app element');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
