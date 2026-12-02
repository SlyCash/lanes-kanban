import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Status } from '../lib/types';

export interface DropTarget {
  status: Status;
  /** Index among the visible cards of that column, excluding the dragged card. */
  index: number;
}

interface Session {
  pointerId: number;
  pointerType: string;
  taskId: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  active: boolean;
  target: DropTarget | null;
  timer?: number;
  raf?: number;
  cleanup: () => void;
}

const MOUSE_THRESHOLD = 4; // px moved before a mouse press becomes a drag
const TOUCH_DELAY = 220; // ms long-press before a touch becomes a drag
const TOUCH_TOLERANCE = 8; // px a finger may wander during the long-press
const EDGE = 56; // px from an edge where auto-scroll kicks in

/**
 * Pointer-based drag and drop (mouse, pen and touch) with no dependencies.
 *
 * - Mouse: drag starts after a few pixels of movement, so clicks still open the card.
 * - Touch: long-press to pick a card up; a quick swipe still scrolls the board.
 * - The dragged card follows the pointer in a floating "ghost"; a placeholder shows
 *   where it will land. Near the edges the board and columns auto-scroll.
 */
export function useDragAndDrop(onDrop: (taskId: string, target: DropTarget) => void) {
  const [dragging, setDragging] = useState<{ taskId: string; width: number; height: number } | null>(null);
  const [target, setTarget] = useState<DropTarget | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const session = useRef<Session | null>(null);
  const suppressClick = useRef(false);
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  const ghostTransform = useCallback(() => {
    const s = session.current;
    if (!s) return undefined;
    return `translate3d(${s.x - s.offsetX}px, ${s.y - s.offsetY}px, 0) rotate(2.5deg)`;
  }, []);

  const computeTarget = useCallback(() => {
    const s = session.current;
    const board = boardRef.current;
    if (!s || !board) return;

    const boardRect = board.getBoundingClientRect();
    let next: DropTarget | null = null;

    if (s.x >= boardRect.left && s.x <= boardRect.right && s.y >= boardRect.top && s.y <= boardRect.bottom) {
      const columns = Array.from(board.querySelectorAll<HTMLElement>('[data-column]'));
      // Pick the column under the pointer, or the nearest one when over a gap.
      let best: HTMLElement | null = null;
      let bestDist = Infinity;
      for (const col of columns) {
        const r = col.getBoundingClientRect();
        const dist = s.x < r.left ? r.left - s.x : s.x > r.right ? s.x - r.right : 0;
        if (dist < bestDist) {
          bestDist = dist;
          best = col;
        }
      }
      if (best) {
        const cards = Array.from(best.querySelectorAll<HTMLElement>('[data-card-id]')).filter(
          (el) => el.dataset.cardId !== s.taskId,
        );
        let index = 0;
        for (const card of cards) {
          const r = card.getBoundingClientRect();
          if (s.y > r.top + r.height / 2) index += 1;
        }
        next = { status: best.dataset.column as Status, index };
      }
    }

    const prev = s.target;
    if (prev?.status !== next?.status || prev?.index !== next?.index) {
      s.target = next;
      setTarget(next);
    }
  }, []);

  const moveGhost = useCallback(() => {
    const ghost = document.querySelector<HTMLElement>('[data-drag-ghost]');
    const t = ghostTransform();
    if (ghost && t) ghost.style.transform = t;
  }, [ghostTransform]);

  // Auto-scroll the board horizontally and the hovered column vertically.
  const autoScroll = useCallback(() => {
    const s = session.current;
    const board = boardRef.current;
    if (!s || !s.active || !board) return;

    const speed = (distance: number) => Math.ceil(((EDGE - distance) / EDGE) * 14);
    const br = board.getBoundingClientRect();
    let scrolled = false;
    if (s.x < br.left + EDGE && board.scrollLeft > 0) {
      board.scrollLeft -= speed(Math.max(0, s.x - br.left));
      scrolled = true;
    } else if (s.x > br.right - EDGE && board.scrollLeft < board.scrollWidth - board.clientWidth) {
      board.scrollLeft += speed(Math.max(0, br.right - s.x));
      scrolled = true;
    }

    const status = s.target?.status;
    const body = status
      ? board.querySelector<HTMLElement>(`[data-column="${status}"] [data-column-body]`)
      : null;
    if (body) {
      const r = body.getBoundingClientRect();
      if (s.y < r.top + EDGE && s.y > r.top - EDGE && body.scrollTop > 0) {
        body.scrollTop -= speed(Math.max(0, s.y - r.top));
        scrolled = true;
      } else if (s.y > r.bottom - EDGE && s.y < r.bottom + EDGE && body.scrollTop < body.scrollHeight - body.clientHeight) {
        body.scrollTop += speed(Math.max(0, r.bottom - s.y));
        scrolled = true;
      }
    }
    if (scrolled) computeTarget();
    s.raf = requestAnimationFrame(autoScroll);
  }, [computeTarget]);

  const activate = useCallback(() => {
    const s = session.current;
    if (!s || s.active) return;
    s.active = true;
    document.body.classList.add('is-dragging');
    if (s.pointerType === 'touch') navigator.vibrate?.(8);
    setDragging({ taskId: s.taskId, width: s.width, height: s.height });
    computeTarget();
    s.raf = requestAnimationFrame(autoScroll);
  }, [autoScroll, computeTarget]);

  const end = useCallback((drop: boolean) => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    s.cleanup();
    window.clearTimeout(s.timer);
    if (s.raf) cancelAnimationFrame(s.raf);
    document.body.classList.remove('is-dragging');

    if (s.active) {
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 0);
      if (drop && s.target) onDropRef.current(s.taskId, s.target);
    }
    setDragging(null);
    setTarget(null);
  }, []);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>, taskId: string) => {
      if (e.button !== 0 || session.current) return;
      const el = e.currentTarget;
      const rect = el.getBoundingClientRect();

      const onMove = (ev: PointerEvent) => {
        const s = session.current;
        if (!s || ev.pointerId !== s.pointerId) return;
        s.x = ev.clientX;
        s.y = ev.clientY;
        const dist = Math.hypot(s.x - s.startX, s.y - s.startY);
        if (!s.active) {
          if (s.pointerType === 'touch') {
            if (dist > TOUCH_TOLERANCE) end(false); // it's a scroll, not a drag
          } else if (dist > MOUSE_THRESHOLD) {
            activate();
          }
          return;
        }
        ev.preventDefault();
        moveGhost();
        computeTarget();
      };
      const onUp = (ev: PointerEvent) => {
        if (session.current && ev.pointerId === session.current.pointerId) end(true);
      };
      const onCancel = (ev: PointerEvent) => {
        if (session.current && ev.pointerId === session.current.pointerId) end(false);
      };
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') end(false);
      };
      // While a touch drag is active, stop the page from scrolling under the finger.
      const onTouchMove = (ev: TouchEvent) => {
        if (session.current?.active) ev.preventDefault();
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('keydown', onKey);
      document.addEventListener('touchmove', onTouchMove, { passive: false });

      session.current = {
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        taskId,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        width: rect.width,
        height: rect.height,
        active: false,
        target: null,
        cleanup: () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          window.removeEventListener('keydown', onKey);
          document.removeEventListener('touchmove', onTouchMove);
        },
      };
      if (e.pointerType === 'touch') {
        session.current.timer = window.setTimeout(activate, TOUCH_DELAY);
      }
    },
    [activate, computeTarget, end, moveGhost],
  );

  // Abort a drag if the component unmounts mid-gesture.
  useEffect(() => () => end(false), [end]);

  return {
    boardRef,
    draggingId: dragging?.taskId ?? null,
    ghostSize: dragging ? { width: dragging.width, height: dragging.height } : null,
    target,
    ghostTransform,
    onPointerDown,
    /** True right after a drag ends, so the card's click handler can ignore it. */
    shouldIgnoreClick: () => suppressClick.current,
    isPending: () => session.current !== null,
  };
}
