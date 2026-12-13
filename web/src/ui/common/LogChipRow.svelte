<!--
  Horizontally scrolling row of LogChips with 16 px side padding.
  Props: children: Snippet
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="chips">{@render children()}</div>

<style>
  .chips {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 16px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
</style>
