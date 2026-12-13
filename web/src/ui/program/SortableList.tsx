import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { classNames } from '../common/classNames';
import styles from './SortableList.module.css';

interface SortableListProps<T> {
  items: T[];
  getKey: (item: T) => number;
  /** Called with the keys in their new order after a drop or an arrow-key move. */
  onReorder: (ids: number[]) => void;
  renderRow: (item: T, index: number) => ReactNode;
}

/** What the rows need to render while a drag is in progress. */
interface DragView { from: number; over: number; dy: number; size: number }

/** Pointer and layout bookkeeping of a drag. Mutated freely: nothing here may trigger a render. */
interface DragState {
  active: boolean;
  from: number;
  over: number;
  pointerId: number;
  startY: number;
  startScroll: number;
  clientY: number;
  scroller: HTMLElement | null;
  tops: number[];
  heights: number[];
  frame: number;
}

const AUTOSCROLL_EDGE_PX = 64;
const AUTOSCROLL_STEP_PX = 12;

function newDragState(): DragState {
  return {
    active: false, from: 0, over: 0, pointerId: -1, startY: 0, startScroll: 0, clientY: 0,
    scroller: null, tops: [], heights: [], frame: 0,
  };
}

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    const overflow = getComputedStyle(parent).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return parent;
  }
  return null;
}

function move<U>(list: U[], from: number, to: number): U[] {
  const copy = [...list];
  copy.splice(to, 0, copy.splice(from, 1)[0]);
  return copy;
}

/** The row element of `list` that contains `grip`. */
function rowOf(list: HTMLElement, grip: Element): HTMLElement | null {
  let el: HTMLElement | null = grip instanceof HTMLElement ? grip : null;
  while (el && el.parentElement !== list) el = el.parentElement;
  return el;
}

/** How far row `i` is pushed to make room for the dragged row. */
function shiftOf(i: number, drag: DragView | null): number {
  if (!drag) return 0;
  if (i === drag.from) return drag.dy;
  if (drag.from < drag.over && i > drag.from && i <= drag.over) return -drag.size;
  if (drag.from > drag.over && i >= drag.over && i < drag.from) return drag.size;
  return 0;
}

/**
 * Vertical list reordered by dragging. Any element with a `data-grip` attribute inside a row is the handle
 * (`DragGrip`): pointer events, so it works with touch. A focused handle also moves its row with ArrowUp / ArrowDown.
 * Rows must not have margins between them (use padding inside the row).
 */
export function SortableList<T>({ items, getKey, onReorder, renderRow }: SortableListProps<T>) {
  // Shows the dropped order at once; it is replaced whenever the `items` prop changes.
  const [order, setOrder] = useState(items);
  const [seenItems, setSeenItems] = useState(items);
  if (items !== seenItems) {
    setSeenItems(items);
    setOrder(items);
  }

  const [drag, setDrag] = useState<DragView | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dragState = useRef(newDragState());
  const gripToFocus = useRef<number | null>(null);

  useEffect(() => {
    const state = dragState.current;
    return () => cancelAnimationFrame(state.frame);
  }, []);

  // A reordered row is moved in the DOM, which drops focus, so a keyboard move puts it back on the grip.
  useEffect(() => {
    if (gripToFocus.current === null) return;
    listRef.current?.children[gripToFocus.current]?.querySelector<HTMLElement>('[data-grip]')?.focus();
    gripToFocus.current = null;
  }, [order]);

  function updateDrag() {
    const state = dragState.current;
    const { from, tops, heights } = state;
    const last = heights.length - 1;
    const scrolled = state.scroller ? state.scroller.scrollTop - state.startScroll : 0;
    const lowest = -tops[from];
    const highest = tops[last] + heights[last] - (tops[from] + heights[from]);
    const dy = Math.min(Math.max(state.clientY - state.startY + scrolled, lowest), highest);
    const center = tops[from] + heights[from] / 2 + dy;
    let over = 0;
    for (let j = 0; j < heights.length; j++) {
      if (j !== from && tops[j] + heights[j] / 2 < center) over++;
    }
    state.over = over;
    setDrag({ from, over, dy, size: heights[from] });
  }

  function autoscroll() {
    const state = dragState.current;
    if (!state.active) return;
    if (state.scroller) {
      const rect = state.scroller.getBoundingClientRect();
      if (state.clientY < rect.top + AUTOSCROLL_EDGE_PX) state.scroller.scrollTop -= AUTOSCROLL_STEP_PX;
      else if (state.clientY > rect.bottom - AUTOSCROLL_EDGE_PX) state.scroller.scrollTop += AUTOSCROLL_STEP_PX;
      updateDrag();
    }
    state.frame = requestAnimationFrame(autoscroll);
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    const state = dragState.current;
    const list = listRef.current;
    const grip = e.target instanceof Element ? e.target.closest('[data-grip]') : null;
    if (!list || !grip || state.active || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const row = rowOf(list, grip);
    if (!row) return;

    const rows = Array.from(list.children) as HTMLElement[];
    state.tops = rows.map((r) => r.offsetTop);
    state.heights = rows.map((r) => r.offsetHeight);
    state.scroller = scrollParent(list);
    state.startScroll = state.scroller?.scrollTop ?? 0;
    state.startY = state.clientY = e.clientY;
    state.pointerId = e.pointerId;
    state.from = state.over = rows.indexOf(row);
    state.active = true;
    setDrag({ from: state.from, over: state.from, dy: 0, size: state.heights[state.from] });
    grip.setPointerCapture(e.pointerId);
    e.preventDefault();
    state.frame = requestAnimationFrame(autoscroll);
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const state = dragState.current;
    if (!state.active || e.pointerId !== state.pointerId) return;
    state.clientY = e.clientY;
    updateDrag();
  }

  function endDrag(e: PointerEvent<HTMLDivElement>, drop: boolean) {
    const state = dragState.current;
    if (!state.active || e.pointerId !== state.pointerId) return;
    cancelAnimationFrame(state.frame);
    state.active = false;
    setDrag(null);
    if (drop && state.from !== state.over) {
      const reordered = move(order, state.from, state.over);
      setOrder(reordered);
      onReorder(reordered.map(getKey));
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const list = listRef.current;
    const grip = e.target instanceof Element ? e.target.closest('[data-grip]') : null;
    const row = list && grip && rowOf(list, grip);
    if (!list || !row) return;
    const from = Array.from(list.children).indexOf(row);
    const to = from + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= order.length) return;
    e.preventDefault();
    const reordered = move(order, from, to);
    gripToFocus.current = to;
    setOrder(reordered);
    onReorder(reordered.map(getKey));
  }

  return (
    <div
      ref={listRef}
      className={styles.list}
      role="list"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => endDrag(e, true)}
      onPointerCancel={(e) => endDrag(e, false)}
      onKeyDown={handleKeyDown}
    >
      {order.map((item, i) => (
        <div
          key={getKey(item)}
          role="listitem"
          className={classNames(styles.row, drag?.from === i && styles.dragging, drag !== null && drag.from !== i && styles.settling)}
          style={drag ? { transform: `translateY(${shiftOf(i, drag)}px)` } : undefined}
        >
          {renderRow(item, i)}
        </div>
      ))}
    </div>
  );
}
