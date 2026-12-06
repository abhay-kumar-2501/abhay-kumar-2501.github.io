"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/**
 * True while the element is in, or within `margin` of, the viewport. Used to mount a Liveline canvas only when
 * it can be seen: its draw loop repaints every frame forever, even for a still chart.
 */
export function useInView(ref: RefObject<Element | null>, { margin = "200px 0px" }: { margin?: string } = {}) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => setInView(entries.some((e) => e.isIntersecting)), {
      rootMargin: margin,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return inView;
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** True while the tab is visible (document.visibilityState === "visible"). */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );
}
