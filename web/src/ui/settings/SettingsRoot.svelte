<script lang="ts">
  import CsvImportScreen from './CsvImportScreen.svelte';
  import OneRmScreen from './OneRmScreen.svelte';
  import SettingsMain from './SettingsMain.svelte';

  let { segments }: { segments: string[] } = $props();
</script>

{#if segments[0] === 'one-rm'}
  <OneRmScreen />
{:else if segments[0] === 'csv-import'}
  <CsvImportScreen />
{:else}
  <SettingsMain />
{/if}
