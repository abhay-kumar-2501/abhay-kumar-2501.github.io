"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * True while the element is in, or within `margin` of, the viewport. Used to mount a Liveline canvas only when
 * it can be seen: its draw loop repaints every frame forever, even for a still chart. Without
 * IntersectionObserver the element counts as in view.
 */
export function useInView(ref: RefObject<Element | null>, { margin = "400px 0px" }: { margin?: string } = {}) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time fallback for old browsers
      setInView(true);
      return;
    }
    const io = new IntersectionObserver((entries) => setInView(entries.some((e) => e.isIntersecting)), {
      rootMargin: margin,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return inView;
}
