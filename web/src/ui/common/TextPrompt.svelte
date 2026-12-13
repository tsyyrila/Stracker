<!--
  Dialog with one text field. Confirm is disabled while the trimmed text is empty.
  Props: open: boolean, title: string, label?: string (placeholder / aria-label), initial?: string,
         confirmLabel?: string ('OK'), onconfirm: (text: string) => void, oncancel: () => void
-->
<script lang="ts">
  import { fade } from 'svelte/transition';

  let { open, title, label = '', initial = '', confirmLabel = 'OK', onconfirm, oncancel }: {
    open: boolean;
    title: string;
    label?: string;
    initial?: string;
    confirmLabel?: string;
    onconfirm: (text: string) => void;
    oncancel: () => void;
  } = $props();

  let text = $state('');
  $effect(() => {
    if (open) text = initial;
  });

  const valid = $derived(text.trim().length > 0);

  function submit() {
    if (valid) onconfirm(text.trim());
  }
  function focusSelect(node: HTMLInputElement) {
    node.focus();
    node.select();
  }
</script>

<svelte:window onkeydown={(e) => open && e.key === 'Escape' && oncancel()} />

{#if open}
  <div class="scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && oncancel()} transition:fade={{ duration: 120 }}>
    <form class="dialog" aria-label={title} onsubmit={(e) => { e.preventDefault(); submit(); }}>
      <h2>{title}</h2>
      <input class="text-input" type="text" bind:value={text} placeholder={label} aria-label={label || title} use:focusSelect />
      <div class="buttons">
        <button type="button" onclick={oncancel}>Cancel</button>
        <button type="submit" class="confirm" disabled={!valid}>{confirmLabel}</button>
      </div>
    </form>
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 110;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: var(--scrim);
  }
  .dialog {
    width: 100%;
    max-width: 360px;
    padding: 20px 20px 8px;
    background: #1c1c1c;
    border: 1px solid var(--outline);
    border-radius: 10px;
  }
  h2 {
    margin: 0 0 12px;
    font-size: 18px;
    font-weight: 500;
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 4px;
    margin-top: 12px;
  }
  .buttons button {
    min-height: var(--touch);
    padding: 0 14px;
    border-radius: var(--radius);
    color: var(--on-surface-variant);
    font-weight: 500;
  }
  .buttons .confirm {
    color: var(--accent);
  }
  .buttons .confirm:disabled {
    opacity: 0.38;
  }
</style>
