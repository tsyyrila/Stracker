<!--
  Screen header below the status bar.
  Props: title: string, onback?: () => void (shows the back button), actions?: Snippet (icon buttons on the right)
  Use IconButton-style children: <button class="top-action"> ... </button> (see MainActions).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let { title, onback, actions }: {
    title: string;
    onback?: () => void;
    actions?: Snippet;
  } = $props();
</script>

<header class="bar">
  {#if onback}
    <button type="button" class="top-action" aria-label="Back" onclick={onback}><Icon name="arrow-left" size={22} /></button>
  {/if}
  <h1 class:padded={!onback}>{title}</h1>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
  .bar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: calc(56px + var(--inset-top));
    padding: var(--inset-top) calc(4px + var(--inset-right)) 0 calc(4px + var(--inset-left));
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  h1 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 19px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  h1.padded {
    padding-left: 12px;
  }
  .actions {
    display: flex;
    align-items: center;
  }
  .bar :global(.top-action) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--touch);
    min-height: var(--touch);
    border-radius: var(--radius);
    color: var(--on-surface-variant);
  }
  .bar :global(.top-action:active) {
    background: var(--surface-variant);
  }
</style>
