<!--
  Bottom sheet with backdrop. Closes on backdrop tap, Escape, or by dragging the handle area down.
  Props: open: boolean, onclose: () => void, title?: string, children: Snippet
  Content scrolls inside the sheet; the sheet is at most 85% of the viewport high.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade, fly } from 'svelte/transition';

  let { open, onclose, title, children }: {
    open: boolean;
    onclose: () => void;
    title?: string;
    children: Snippet;
  } = $props();

  let dragY = $state(0);
  let dragging = $state(false);
  let startY = 0;
  let startT = 0;

  function down(e: PointerEvent) {
    dragging = true;
    startY = e.clientY;
    startT = e.timeStamp;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (dragging) dragY = Math.max(0, e.clientY - startY);
  }
  function up(e: PointerEvent) {
    if (!dragging) return;
    dragging = false;
    const velocity = dragY / Math.max(1, e.timeStamp - startT);
    if (dragY > 100 || (dragY > 30 && velocity > 0.5)) onclose();
    dragY = 0;
  }
</script>

<svelte:window onkeydown={(e) => open && e.key === 'Escape' && onclose()} />

{#if open}
  <div class="backdrop" role="presentation" onclick={onclose} transition:fade={{ duration: 150 }}></div>
  <div
    class="sheet"
    class:dragging
    role="dialog"
    aria-modal="true"
    aria-label={title}
    style:transform={dragY ? `translateY(${dragY}px)` : undefined}
    transition:fly={{ y: 400, duration: 200 }}
  >
    <div class="grab" role="presentation" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
      <div class="handle"></div>
      {#if title}<div class="title">{title}</div>{/if}
    </div>
    <div class="content">{@render children()}</div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: var(--scrim);
  }
  .sheet {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 101;
    display: flex;
    flex-direction: column;
    max-height: 85dvh;
    background: #1c1c1c;
    border-top: 1px solid var(--outline);
    border-radius: 16px 16px 0 0;
    padding-bottom: var(--inset-bottom);
  }
  .sheet:not(.dragging) {
    transition: transform 0.15s;
  }
  .grab {
    flex: none;
    padding: 10px 16px 6px;
    touch-action: none;
    cursor: grab;
  }
  .handle {
    width: 36px;
    height: 4px;
    margin: 0 auto 8px;
    border-radius: 2px;
    background: var(--outline);
  }
  .title {
    font-size: 16px;
    font-weight: 500;
  }
  .content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
</style>
