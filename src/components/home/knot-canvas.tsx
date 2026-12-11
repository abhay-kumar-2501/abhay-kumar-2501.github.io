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
  const bleed = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const view = useRef<KnotView | null>(null);

  useEffect(() => {
    const el = box.current;
    const wide = bleed.current;
    if (!el || !wide || !main.current || !overlay.current) return;
    const v = new KnotView(main.current, overlay.current, prefersReducedMotion());
    view.current = v;
    const root = document.documentElement;
    // The page's width without a classic scrollbar (clientWidth), so the bleed never causes a sideways scroll.
    const fit = () => wide.style.setProperty("--page-w", `${root.clientWidth}px`);
    const measure = () => {
      const r = el.getBoundingClientRect();
      v.resize(r.width, r.height, parseFloat(getComputedStyle(root).getPropertyValue("--gutter")) || 20);
    };
    fit();
    measure();
    // A window resize, or a scrollbar appearing or going (the root's box changes without a window resize).
    const rootRo = new ResizeObserver(fit);
    rootRo.observe(root);
    window.addEventListener("resize", fit);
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
      rootRo.disconnect();
      window.removeEventListener("resize", fit);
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
        {/* The bleed: as wide as the page (--page-w, set from clientWidth; the container's width until then) up to
            1680px, centred on the container so Today stays on its axis. The line ends sit one gutter in from its
            sides, under the labels, and the canvases fade into the ground towards its edges. */}
        <div
          ref={bleed}
          className="ml-[calc(50%-var(--knot-w)/2)] w-(--knot-w) [--knot-w:min(var(--page-w,100%),1680px)]"
        >
          <div
            ref={box}
            className="relative h-[280px] [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_86%,transparent)] sm:h-[420px] lg:h-[360px]"
          >
            <canvas ref={main} role="img" aria-label={label} className="absolute inset-0 size-full" />
            <canvas ref={overlay} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
          </div>
          <p aria-hidden className="mt-2 grid grid-cols-[1fr_auto_1fr] gap-4 px-gutter type-caption text-muted-foreground">
            <span>20 years ago</span>
            <span>Today</span>
            <span className="text-right">20 years from now</span>
          </p>
        </div>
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
