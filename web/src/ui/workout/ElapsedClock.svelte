<!--
  Elapsed time since a start instant, ticking on whole seconds.
  Props: startedAt: number (epoch ms)
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import MonoText from '../common/MonoText.svelte';
  import { elapsedText } from './format';

  let { startedAt }: { startedAt: number } = $props();

  let now = $state(Date.now());
  onMount(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      now = Date.now();
      timer = setTimeout(tick, 1000 - ((now - startedAt) % 1000 + 1000) % 1000);
    };
    tick();
    return () => clearTimeout(timer);
  });
</script>

<MonoText text={elapsedText((now - startedAt) / 1000)} class="clock" />

<style>
  :global(.clock) {
    padding: 0 8px;
    font-size: 17px;
    color: var(--on-surface-variant);
  }
</style>
