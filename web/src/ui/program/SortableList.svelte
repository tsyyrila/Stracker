<!--
  Vertical list reordered by dragging. Any element with a data-grip attribute inside a row is the handle: pointer
  events, so it works with touch. A focused handle also moves its row with ArrowUp / ArrowDown. Rows must not have
  margins between them (use padding inside the row).
  Props: items: T[], key: (item: T) => number, onreorder: (ids: number[]) => void,
         row: Snippet<[item: T, index: number]>
-->
<script lang="ts" generics="T">
  import { tick, type Snippet } from 'svelte';

  let { items, key, onreorder, row }: {
    items: T[];
    key: (item: T) => number;
    onreorder: (ids: number[]) => void;
    row: Snippet<[item: T, index: number]>;
  } = $props();

  // Shows the dropped order at once; it is replaced when the items prop changes.
  let order = $derived(items);

  interface Drag { from: number; over: number; dy: number; size: number }
  let drag = $state<Drag | null>(null);
  let listEl: HTMLElement;

  let pointerId = -1;
  let startY = 0;
  let startScroll = 0;
  let clientY = 0;
  let scroller: HTMLElement | null = null;
  let tops: number[] = [];
  let heights: number[] = [];
  let frame = 0;

  function scrollParent(el: HTMLElement): HTMLElement | null {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const overflow = getComputedStyle(p).overflowY;
      if (overflow === 'auto' || overflow === 'scroll') return p;
    }
    return null;
  }

  function move<U>(list: U[], from: number, to: number): U[] {
    const copy = [...list];
    copy.splice(to, 0, copy.splice(from, 1)[0]);
    return copy;
  }

  function update() {
    if (!drag) return;
    const { from } = drag;
    const last = heights.length - 1;
    const scrolled = scroller ? scroller.scrollTop - startScroll : 0;
    const lo = -tops[from];
    const hi = tops[last] + heights[last] - (tops[from] + heights[from]);
    const dy = Math.min(Math.max(clientY - startY + scrolled, lo), hi);
    const center = tops[from] + heights[from] / 2 + dy;
    let over = 0;
    for (let j = 0; j < heights.length; j++) {
      if (j !== from && tops[j] + heights[j] / 2 < center) over++;
    }
    drag = { from, over, dy, size: heights[from] };
  }

  function autoscroll() {
    if (!drag) return;
    if (scroller) {
      const rect = scroller.getBoundingClientRect();
      const edge = 64;
      if (clientY < rect.top + edge) scroller.scrollTop -= 12;
      else if (clientY > rect.bottom - edge) scroller.scrollTop += 12;
      update();
    }
    frame = requestAnimationFrame(autoscroll);
  }

  function rowOf(grip: Element): HTMLElement | null {
    let el: HTMLElement | null = grip as HTMLElement;
    while (el && el.parentElement !== listEl) el = el.parentElement;
    return el;
  }

  function down(e: PointerEvent) {
    const grip = (e.target as Element).closest('[data-grip]');
    if (!grip || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const rowEl = rowOf(grip);
    if (!rowEl) return;
    const rows = Array.from(listEl.children) as HTMLElement[];
    tops = rows.map((r) => r.offsetTop);
    heights = rows.map((r) => r.offsetHeight);
    scroller = scrollParent(listEl);
    startScroll = scroller?.scrollTop ?? 0;
    startY = clientY = e.clientY;
    pointerId = e.pointerId;
    const from = rows.indexOf(rowEl);
    drag = { from, over: from, dy: 0, size: heights[from] };
    grip.setPointerCapture(e.pointerId);
    e.preventDefault();
    frame = requestAnimationFrame(autoscroll);
  }

  function moved(e: PointerEvent) {
    if (!drag || e.pointerId !== pointerId) return;
    clientY = e.clientY;
    update();
  }

  function end(e: PointerEvent, commit: boolean) {
    if (!drag || e.pointerId !== pointerId) return;
    cancelAnimationFrame(frame);
    const { from, over } = drag;
    drag = null;
    if (commit && from !== over) {
      order = move(order, from, over);
      onreorder(order.map(key));
    }
  }

  async function keydown(e: KeyboardEvent) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const grip = (e.target as Element).closest('[data-grip]');
    const rowEl = grip && rowOf(grip);
    if (!rowEl) return;
    const from = Array.from(listEl.children).indexOf(rowEl);
    const to = from + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= order.length) return;
    e.preventDefault();
    order = move(order, from, to);
    onreorder(order.map(key));
    await tick();
    listEl.children[to]?.querySelector<HTMLElement>('[data-grip]')?.focus();
  }

  function shift(i: number): number {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (drag.from < drag.over && i > drag.from && i <= drag.over) return -drag.size;
    if (drag.from > drag.over && i >= drag.over && i < drag.from) return drag.size;
    return 0;
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="list"
  role="list"
  bind:this={listEl}
  onpointerdown={down}
  onpointermove={moved}
  onpointerup={(e) => end(e, true)}
  onpointercancel={(e) => end(e, false)}
  onkeydown={keydown}
>
  {#each order as item, i (key(item))}
    <div
      class="row"
      role="listitem"
      class:dragging={drag?.from === i}
      class:settling={drag !== null && drag.from !== i}
      style:transform={drag ? `translateY(${shift(i)}px)` : undefined}
    >
      {@render row(item, i)}
    </div>
  {/each}
</div>

<style>
  .list {
    position: relative;
  }
  .row {
    position: relative;
    background: var(--bg);
  }
  .row.settling {
    transition: transform 0.15s;
  }
  .row.dragging {
    z-index: 2;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.6);
  }
  .list :global([data-grip]) {
    touch-action: none;
    cursor: grab;
    user-select: none;
    -webkit-touch-callout: none;
  }
</style>
