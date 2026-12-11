"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { prefersReducedMotion, subscribeReducedMotion } from "@/components/charts/motion-gate";

import { KnotView } from "./knot-view";

/**
 * The knot's client part (hero-knot.tsx places it): a figure with the two canvases (knot-view.ts draws them), the
 * three labels under them and the server-rendered fine print (`children`, the figcaption, last), then "Draw again"
 * after the figure. The view is told the box's size (a ResizeObserver, and a resolution media query so a change of
 * devicePixelRatio, such as moving the window to another screen, re-sizes the bitmaps), whether it is on screen and at least half in view (an IntersectionObserver: the build starts the
 * first time it is half in view), whether the tab is visible, the reduced-motion preference and theme flips (a
 * MutationObserver on `data-theme`, so the redraw lands before the next paint). Everything is removed on unmount.
 */
export function KnotCanvas({ label, children }: { label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const view = useRef<KnotView | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || !main.current || !overlay.current) return;
    const v = new KnotView(main.current, overlay.current, prefersReducedMotion());
    view.current = v;
    const measure = () => {
      const r = el.getBoundingClientRect();
      v.resize(r.width, r.height);
    };
    measure();
    // devicePixelRatio changes fire no resize: watch the current resolution and re-arm on each change.
    let dprQuery: MediaQueryList | null = null;
    const watchDpr = () => {
      dprQuery?.removeEventListener("change", onDpr);
      dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      dprQuery.addEventListener("change", onDpr);
    };
    const onDpr = () => {
      measure();
      watchDpr();
    };
    watchDpr();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        v.setInView(e.isIntersecting, e.isIntersecting && e.intersectionRatio >= 0.5);
      },
      { threshold: [0, 0.5] },
    );
    io.observe(el);
    const onVisibility = () => v.setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    const offReduced = subscribeReducedMotion(() => v.setReduced(prefersReducedMotion()));
    const mo = new MutationObserver(() => v.recolour());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      dprQuery?.removeEventListener("change", onDpr);
      offReduced();
      document.removeEventListener("visibilitychange", onVisibility);
      v.destroy();
      view.current = null;
    };
  }, []);

  return (
    <>
      <figure>
        {/* Full bleed: the box spans the page edge to edge (100cqw of <body>, a size container, so the scrollbar is
            never included and nothing scrolls sideways), centred on the container, so Today stays on its axis. Both
            canvases fade into the ground at the screen edges. */}
        <div
          ref={box}
          className="relative ml-[calc(50%-50cqw)] h-[280px] w-[100cqw] [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)] sm:h-[420px]"
        >
          <canvas ref={main} role="img" aria-label={label} className="absolute inset-0 size-full" />
          <canvas ref={overlay} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
        </div>
        <p aria-hidden className="mt-2 grid grid-cols-[1fr_auto_1fr] gap-4 px-1 type-caption text-muted-foreground">
          <span>20 years ago</span>
          <span>Today</span>
          <span className="text-right">20 years from now</span>
        </p>
        {children}
      </figure>
      <button
        type="button"
        data-print="hide"
        onClick={() => view.current?.again()}
        className="link mt-2 inline-flex min-h-11 cursor-pointer items-center type-small font-semibold"
      >
        Draw again
      </button>
    </>
  );
}
