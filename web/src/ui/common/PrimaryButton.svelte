<!--
  The one filled button of a screen.
  Props: text?: string, children?: Snippet, onclick: () => void, disabled?: boolean, class?: string
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { text, children, onclick, disabled = false, class: cls = '' }: {
    text?: string;
    children?: Snippet;
    onclick: () => void;
    disabled?: boolean;
    class?: string;
  } = $props();
</script>

<button type="button" class="btn {cls}" {disabled} {onclick}>{#if children}{@render children()}{:else}{text}{/if}</button>

<style>
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 48px;
    padding: 0 20px;
    border-radius: var(--radius);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .btn:active:not(:disabled) {
    filter: brightness(0.85);
  }
  .btn:disabled {
    opacity: 0.38;
  }
</style>
