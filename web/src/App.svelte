<script lang="ts">
  import { ready } from './db/client';
  import AppShell from './ui/common/AppShell.svelte';
  import './ui/common/theme.css';

  function describe(e: unknown): string {
    const detail = e instanceof Error ? e.message : String(e);
    return `This browser cannot store data offline. Use Safari 16.4+ or Chrome. (${detail})`;
  }
</script>

{#await ready}
  <div class="status" role="status">Loading…</div>
{:then}
  <AppShell />
{:catch error}
  <div class="status error" role="alert">{describe(error)}</div>
{/await}

<style>
  .status {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100dvh;
    padding: 24px;
    text-align: center;
    color: var(--on-surface-variant);
  }
  .error {
    color: var(--error);
  }
</style>
