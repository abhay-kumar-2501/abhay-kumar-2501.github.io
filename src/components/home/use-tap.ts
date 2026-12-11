import { useEffect, useRef, type PointerEvent, type RefObject } from "react";

const TAP_MS = 500;
const TAP_SLOP = 10;

/**
 * Touch taps for a chart that reads on hover. A tap is a short touch (under 500ms) that moves under 10px, so a
 * vertical swipe (the browser pans the page; `touch-pan-y` must be set on the element) is never a tap. Spread the
 * handlers on the element; `onTap` gets the pointer-up event.
 */
export function useTap(onTap: (e: PointerEvent<HTMLDivElement>) => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      start.current = e.pointerType === "touch" ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    },
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      const s = start.current;
      start.current = null;
      if (s && e.timeStamp - s.t < TAP_MS && Math.hypot(e.clientX - s.x, e.clientY - s.y) < TAP_SLOP) onTap(e);
    },
    onPointerCancel() {
      start.current = null;
    },
  };
}

/** While `active`, a press outside `ref` or Escape calls `clear` (a kept tap reading lets go). */
export function useDismiss(active: boolean, ref: RefObject<HTMLElement | null>, clear: () => void) {
  const latest = useRef(clear);
  useEffect(() => {
    latest.current = clear;
  });
  useEffect(() => {
    if (!active) return;
    const away = (e: globalThis.PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) latest.current();
    };
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") latest.current();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [active, ref]);
}
