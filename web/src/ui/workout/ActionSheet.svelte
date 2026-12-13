<!--
  Bottom sheet listing actions; choosing one closes the sheet and runs it.
  Props: open: boolean, title: string, actions: { label: string; onclick: () => void; danger?: boolean }[],
         onclose: () => void
-->
<script lang="ts">
  import LogRow from '../common/LogRow.svelte';
  import Sheet from '../common/Sheet.svelte';

  let { open, title, actions, onclose }: {
    open: boolean;
    title: string;
    actions: { label: string; onclick: () => void; danger?: boolean }[];
    onclose: () => void;
  } = $props();
</script>

<Sheet {open} {title} {onclose}>
  {#each actions as action (action.label)}
    <LogRow onclick={() => { action.onclick(); onclose(); }}>
      <span class:danger={action.danger}>{action.label}</span>
    </LogRow>
  {/each}
</Sheet>

<style>
  .danger {
    color: var(--error);
  }
</style>
