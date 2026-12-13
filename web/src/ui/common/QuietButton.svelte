<!--
  Outlined secondary button.
  Props: text?: string, children?: Snippet, onclick: () => void, disabled?: boolean, danger?: boolean, class?: string
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let { text, children, onclick, disabled = false, danger = false, class: cls = '' }: {
    text?: string;
    children?: Snippet;
    onclick: () => void;
    disabled?: boolean;
    danger?: boolean;
    class?: string;
  } = $props();
</script>

<button type="button" class="btn {cls}" class:danger {disabled} {onclick}>{#if children}{@render children()}{:else}{text}{/if}</button>

<style>
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 48px;
    padding: 0 16px;
    border: 1px solid var(--outline-variant);
    border-radius: var(--radius);
    color: var(--on-surface);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .btn:active:not(:disabled) {
    background: var(--surface-variant);
  }
  .btn:disabled {
    opacity: 0.38;
  }
  .danger {
    color: var(--error);
  }
</style>
