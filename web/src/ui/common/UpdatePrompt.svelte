<!--
  Bar above the bottom nav shown when a new service worker is waiting. main.ts fills in `pwaUpdate`.
-->
<script module lang="ts">
  export const pwaUpdate = $state({ needed: false, apply: (): void => {} });
</script>

<script lang="ts">
  let dismissed = $state(false);
</script>

{#if pwaUpdate.needed && !dismissed}
  <div class="bar" role="status">
    <span>Update available</span>
    <button type="button" class="reload" onclick={() => pwaUpdate.apply()}>Reload</button>
    <button type="button" class="dismiss" aria-label="Dismiss" onclick={() => (dismissed = true)}>×</button>
  </div>
{/if}

<style>
  .bar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0 var(--inset-right) 0 calc(var(--inset-left) + 16px);
    border-top: var(--hairline) solid var(--outline-variant);
    background: var(--accent-container);
    color: var(--on-accent-container);
  }
  span {
    flex: 1;
  }
  button {
    min-width: var(--touch);
    min-height: var(--touch);
    padding: 0 12px;
  }
  .reload {
    color: var(--accent);
    font-weight: 600;
  }
  .dismiss {
    font-size: 22px;
    color: var(--on-surface-variant);
  }
</style>
