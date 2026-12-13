<!--
  Modal confirmation.
  Props: open: boolean, title: string, text?: string, confirmLabel?: string ('OK'), danger?: boolean,
         onconfirm: () => void, oncancel: () => void
-->
<script lang="ts">
  import { fade } from 'svelte/transition';

  let { open, title, text, confirmLabel = 'OK', danger = false, onconfirm, oncancel }: {
    open: boolean;
    title: string;
    text?: string;
    confirmLabel?: string;
    danger?: boolean;
    onconfirm: () => void;
    oncancel: () => void;
  } = $props();
</script>

<svelte:window onkeydown={(e) => open && e.key === 'Escape' && oncancel()} />

{#if open}
  <div class="scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && oncancel()} transition:fade={{ duration: 120 }}>
    <div class="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
      <h2>{title}</h2>
      {#if text}<p>{text}</p>{/if}
      <div class="buttons">
        <button type="button" onclick={oncancel}>Cancel</button>
        <button type="button" class="confirm" class:danger onclick={onconfirm}>{confirmLabel}</button>
      </div>
    </div>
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
    margin: 0 0 8px;
    font-size: 18px;
    font-weight: 500;
  }
  p {
    margin: 0;
    color: var(--on-surface-variant);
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
  .buttons .danger {
    color: var(--error);
  }
</style>
