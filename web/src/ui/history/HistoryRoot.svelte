<script lang="ts">
  import { navigate } from '../../router';
  import HistoryList from './HistoryList.svelte';
  import SessionDetail from './SessionDetail.svelte';

  let { segments }: { segments: string[] } = $props();

  const id = $derived(segments.length > 0 ? Number(segments[0]) : null);
  const valid = $derived(id !== null && Number.isInteger(id) && id > 0);

  $effect(() => {
    if (segments.length > 0 && !valid) navigate('/history', { replace: true });
  });
</script>

{#if segments.length === 0}
  <HistoryList />
{:else if valid && id !== null}
  {#key id}
    <SessionDetail {id} />
  {/key}
{/if}
