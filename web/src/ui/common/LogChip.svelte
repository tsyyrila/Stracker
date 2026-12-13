<!--
  Selectable chip: filled with the accent when selected, outlined otherwise.
  Props: text: string, selected?: boolean, onclick: () => void, class?: string
-->
<script lang="ts">
  let { text, selected = false, onclick, class: cls = '' }: {
    text: string;
    selected?: boolean;
    onclick: () => void;
    class?: string;
  } = $props();
</script>

<button type="button" class="chip {cls}" class:selected aria-pressed={selected} {onclick}>{text}</button>

<style>
  .chip {
    position: relative;
    flex: none;
    min-height: 34px;
    padding: 6px 12px;
    border: 1px solid var(--outline);
    border-radius: var(--radius);
    color: var(--on-surface-variant);
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
  }
  /* Grows the hit area to the 44 px touch size without making the chip taller. */
  .chip::after {
    content: '';
    position: absolute;
    inset: -5px -2px;
  }
  .selected {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--on-accent);
  }
</style>
