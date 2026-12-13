import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { classNames } from './classNames';
import styles from './Sheet.module.css';
import { useEscapeKey } from './useEscapeKey';
import { usePresence } from './usePresence';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Fills most of the viewport height instead of fitting its content; `children` should flex to fill it. */
  tall?: boolean;
  /** Mounted only while the sheet is visible, so state inside `children` resets on every open. */
  children: ReactNode;
}

const EXIT_MS = 200;
const DISMISS_DISTANCE = 100;
const DISMISS_FLICK_DISTANCE = 30;
const DISMISS_FLICK_VELOCITY = 0.5; // [px/ms]

/**
 * Bottom sheet with backdrop. Closes on backdrop tap, Escape, or by dragging the handle area down.
 * Content scrolls inside the sheet; the sheet is at most 85% of the viewport high (92% when `tall`).
 */
export function Sheet({ open, onClose, title, tall = false, children }: SheetProps) {
  const { mounted, leaving, openCount } = usePresence(open, EXIT_MS);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ y: 0, time: 0 });

  useEscapeKey(open, onClose);

  if (!mounted) return null;

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    setDragging(true);
    dragStart.current = { y: e.clientY, time: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (dragging) setDragY(Math.max(0, e.clientY - dragStart.current.y));
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    setDragging(false);
    const velocity = dragY / Math.max(1, e.timeStamp - dragStart.current.time);
    const flicked = dragY > DISMISS_FLICK_DISTANCE && velocity > DISMISS_FLICK_VELOCITY;
    if (dragY > DISMISS_DISTANCE || flicked) onClose();
    setDragY(0);
  }

  return (
    <>
      <div className={classNames(styles.backdrop, leaving && styles.leaving)} inert={leaving} onClick={onClose} />
      <div
        className={classNames(styles.sheet, tall && styles.tall, dragging && styles.dragging, leaving && styles.leaving)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        inert={leaving}
        style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
      >
        <div
          className={styles.grab}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div className={styles.handle} />
          {title && <div className={styles.title}>{title}</div>}
        </div>
        <div key={openCount} className={styles.content}>{children}</div>
      </div>
    </>
  );
}
