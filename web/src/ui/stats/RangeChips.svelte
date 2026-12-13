<!--
  The shared time range chips (1M, 3M, 6M, 1Y, All).
  Props: range: ChartRange, onpick: (range: ChartRange) => void
-->
<script lang="ts">
  import { CHART_RANGES, type ChartRange } from '../../domain/chartRange';
  import LogChip from '../common/LogChip.svelte';
  import LogChipRow from '../common/LogChipRow.svelte';

  let { range, onpick }: { range: ChartRange; onpick: (range: ChartRange) => void } = $props();
</script>

<LogChipRow>
  {#each CHART_RANGES as r (r.id)}
    <LogChip text={r.label} selected={r.id === range} onclick={() => onpick(r.id)} />
  {/each}
</LogChipRow>
