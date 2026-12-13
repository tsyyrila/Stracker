<!--
  Session notes. Keeps its own text while focused and writes on blur.
  Props: value: string, onchange: (text: string) => void
-->
<script lang="ts">
  import { flushOnHide } from '../common/flushOnHide.svelte';

  let { value, onchange }: { value: string; onchange: (text: string) => void } = $props();

  let local = $state('');
  let focused = false;

  $effect(() => {
    const v = value;
    if (!focused) local = v;
  });

  flushOnHide(() => {
    if (local !== value) onchange(local);
  });
</script>

<textarea
  class="text-input notes"
  rows="3"
  placeholder="Notes"
  aria-label="Notes"
  bind:value={local}
  onfocus={() => (focused = true)}
  onblur={() => {
    focused = false;
    if (local !== value) onchange(local);
  }}
></textarea>

<style>
  .notes {
    display: block;
    resize: vertical;
    min-height: 84px;
    margin: 12px 16px 24px;
    width: calc(100% - 32px);
  }
</style>
