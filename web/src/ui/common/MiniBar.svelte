<!--
  4 px bar filled to fraction (0..1) on a grey track.
  Props: fraction: number, class?: string
-->
<script lang="ts">
  let { fraction, class: cls = '' }: { fraction: number; class?: string } = $props();
  const pct = $derived(Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) * 100 : 0);
</script>

<div class="track {cls}"><div class="fill" style:width="{pct}%"></div></div>

<style>
  .track {
    height: 4px;
    border-radius: 2px;
    background: var(--surface-variant);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: var(--accent);
  }
</style>
