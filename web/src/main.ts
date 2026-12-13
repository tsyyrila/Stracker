/// <reference types="vite-plugin-pwa/client" />
import { mount } from 'svelte';
import { registerSW } from 'virtual:pwa-register';
import App from './App.svelte';
import { pwaUpdate } from './ui/common/UpdatePrompt.svelte';

const updateSW = registerSW({
  onNeedRefresh() {
    pwaUpdate.needed = true;
  },
});
pwaUpdate.apply = () => void updateSW(true);

mount(App, { target: document.getElementById('app')! });
