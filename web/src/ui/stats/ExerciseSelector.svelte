<!--
  Outlined row naming the chosen exercise; opens the picker.
  Props: name: string | null, onclick: () => void
-->
<script lang="ts">
  import Icon from '../common/Icon.svelte';

  let { name, onclick }: { name: string | null; onclick: () => void } = $props();
</script>

<div class="wrap">
  <button type="button" class="selector" {onclick}>
    <span class="name">{name ?? 'Pick an exercise'}</span>
    <Icon name="chevron-down" size={20} />
  </button>
</div>

<style>
  .wrap {
    padding: 16px;
  }
  .selector {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 48px;
    padding: 0 12px;
    border: 1px solid var(--outline-variant);
    border-radius: var(--radius);
    text-align: left;
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
