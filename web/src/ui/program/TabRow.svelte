<!--
  Underlined tab switcher.
  Props: tabs: string[], selected: number, onselect: (index: number) => void
-->
<script lang="ts">
  let { tabs, selected, onselect }: { tabs: string[]; selected: number; onselect: (index: number) => void } = $props();
</script>

<div class="tabs" role="tablist">
  {#each tabs as label, i (label)}
    <button type="button" role="tab" aria-selected={i === selected} class:selected={i === selected} onclick={() => onselect(i)}>
      {label}
    </button>
  {/each}
</div>

<style>
  .tabs {
    flex: none;
    display: flex;
    padding: 0 var(--inset-right) 0 var(--inset-left);
    border-bottom: var(--hairline) solid var(--outline-variant);
  }
  button {
    flex: 1;
    min-height: var(--touch);
    color: var(--on-surface-variant);
    font-weight: 500;
    border-bottom: 2px solid transparent;
  }
  button.selected {
    color: var(--accent);
    border-bottom-color: var(--accent);
  }
</style>
