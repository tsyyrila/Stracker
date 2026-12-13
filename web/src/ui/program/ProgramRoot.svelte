<script lang="ts">
  import ProgramDetail from './ProgramDetail.svelte';
  import ProgramsHome from './ProgramsHome.svelte';
  import TemplateEditor from './TemplateEditor.svelte';
  import Toast from './Toast.svelte';

  let { segments }: { segments: string[] } = $props();

  let tab = $state(0);

  const id = $derived(Number(segments[1]));
  const validId = $derived(Number.isInteger(id) && id > 0);
</script>

{#if segments[0] === 'template' && validId}
  {#key id}<TemplateEditor {id} />{/key}
{:else if segments[0] === 'program' && validId}
  {#key id}<ProgramDetail {id} />{/key}
{:else}
  <ProgramsHome bind:tab />
{/if}
<Toast />
