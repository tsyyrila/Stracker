<!--
  Transient message from toast.ts, shown above the bottom edge. Mount once per feature root. No props.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { toast } from './toast';

  $effect(() => {
    if (!$toast) return;
    const timer = setTimeout(() => toast.set(null), 4000);
    return () => clearTimeout(timer);
  });
</script>

{#if $toast}
  <div class="toast" role="status" transition:fade={{ duration: 120 }}>{$toast}</div>
{/if}

<style>
  .toast {
    position: fixed;
    left: 16px;
    right: 16px;
    bottom: calc(72px + var(--inset-bottom));
    z-index: 120;
    padding: 12px 16px;
    background: #1c1c1c;
    border: 1px solid var(--outline);
    border-radius: var(--radius);
  }
</style>
