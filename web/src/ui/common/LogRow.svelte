<!--
  One list row: 16 px side padding, hairline below when divider, a button when onclick is set.
  Props: divider?: boolean (true), onclick?: () => void, children: Snippet, class?: string
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { divider = true, onclick, children, class: cls = '' }: {
    divider?: boolean;
    onclick?: () => void;
    children: Snippet;
    class?: string;
  } = $props();
</script>

{#if onclick}
  <button type="button" class="row clickable {cls}" class:divider {onclick}>
    {@render children()}
  </button>
{:else}
  <div class="row {cls}" class:divider>
    {@render children()}
  </div>
{/if}

<style>
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: var(--touch);
    padding: 7px 16px;
    text-align: left;
    color: inherit;
  }
  .divider {
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  .clickable:active {
    background: var(--surface-variant);
  }
</style>
