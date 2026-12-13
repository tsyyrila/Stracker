<!--
  Small grey label, one line with ellipsis.
  Props: text?: string, children?: Snippet, class?: string
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { text, children, class: cls = '' }: { text?: string; children?: Snippet; class?: string } = $props();
</script>

<span class="label {cls}">{#if children}{@render children()}{:else}{text}{/if}</span>

<style>
  .label {
    font-size: 12px;
    color: var(--on-surface-variant);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
