<!--
  Outlined tile: value in mono accent above a small label.
  Props: value: string, label: string, class?: string
-->
<script lang="ts">
  import LogLabel from './LogLabel.svelte';
  import MonoText from './MonoText.svelte';

  let { value, label, class: cls = '' }: { value: string; label: string; class?: string } = $props();
</script>

<div class="tile {cls}">
  <MonoText text={value} class="value" />
  <LogLabel text={label} />
</div>

<style>
  .tile {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 10px 12px;
    border: 1px solid var(--outline-variant);
    border-radius: var(--radius);
  }
  .tile :global(.value) {
    color: var(--accent);
    font-size: 22px;
    font-weight: 500;
    line-height: 1.25;
  }
</style>
