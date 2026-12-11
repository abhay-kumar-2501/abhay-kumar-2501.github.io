"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { prefersReducedMotion, subscribeReducedMotion } from "@/components/charts/motion-gate";

import { KnotView, type Frame } from "./knot-view";

/**
 * The knot's client part (hero-knot.tsx places it): a figure with the two canvases (knot-view.ts draws them), the
 * three labels and the server-rendered fine print (`children`, the figcaption, last), then "Draw again" after the
 * figure. From 1024px the box is the hero's whole first screen (the stage, `--stage-h`, set by hero.tsx) behind the
 * intro, with the labels along its bottom; below that it sits under the intro, the labels under it. Either way it
 * spans the window edge to edge. The view is told the box's size and its frame (`Frame`: the room the labels take at
 * the bottom when they sit inside the box, and the intro's box, `[data-knot-clear]` in the same `[data-knot-stage]`,
 * when the intro overlaps the drawing; re-measured when either resizes and when the fonts load; a resolution media
 * query re-sizes the bitmaps when devicePixelRatio changes, such as moving the window to another screen), whether it
 * is on screen and at least half in view (an IntersectionObserver: the build starts the
 * first time it is half in view), whether the tab is visible, the reduced-motion preference and theme flips (a
 * MutationObserver on `data-theme`, so the redraw lands before the next paint). Everything is removed on unmount.
 */
export function KnotCanvas({ label, children }: { label: string; children: ReactNode }) {
  const bleed = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLParagraphElement>(null);
  const main = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const view = useRef<KnotView | null>(null);

  useEffect(() => {
    const el = box.current;
    const wide = bleed.current;
    const marks = labels.current;
    if (!el || !wide || !marks || !main.current || !overlay.current) return;
    const intro = wide.closest("[data-knot-stage]")?.querySelector<HTMLElement>("[data-knot-clear]") ?? null;
    const v = new KnotView(main.current, overlay.current, prefersReducedMotion());
    view.current = v;
    const root = document.documentElement;
    // The page's width without a classic scrollbar (clientWidth), so the bleed never causes a sideways scroll.
    const fit = () => wide.style.setProperty("--page-w", `${root.clientWidth}px`);
    const measure = () => {
      const r = el.getBoundingClientRect();
      const frame: Frame = { top: 10, bottom: 10, clear: [] };
      const box = (b: DOMRect) => ({ x0: b.left - r.left, y0: b.top - r.top, x1: b.right - r.left, y1: b.bottom - r.top });
      const meets = (b: DOMRect) => b.width > 0 && b.top < r.bottom && b.bottom > r.top;
      // The labels inside the box (from 1024px): their strip stays free, with 16px to spare.
      const m = marks.getBoundingClientRect();
      if (m.top < r.bottom && m.bottom > r.top) frame.bottom = Math.max(10, r.bottom - m.top + 16);
      const t = intro?.getBoundingClientRect();
      if (intro && t && meets(t)) {
        if (t.top >= r.top) {
          // From 1024px the intro sits on the drawing: its whole box is kept clear, with room under the faded top.
          frame.top = 24;
          frame.clear = [box(t)];
        } else {
          // Below 1024px the box rises under the action row: each link, and the text of any line of the intro that
          // reaches into the box (its words, not its full-width block), is kept clear.
          for (const e of intro.querySelectorAll("h1, p, a")) {
            let b = e.getBoundingClientRect();
            if (e.tagName !== "A") {
              const range = document.createRange();
              range.selectNodeContents(e);
              b = range.getBoundingClientRect();
            }
            if (meets(b)) frame.clear.push(box(b));
          }
        }
      }
      v.resize(r.width, r.height, frame);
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
    if (intro) ro.observe(intro);
    // The intro's box changes when the web fonts arrive.
    let live = true;
    void document.fonts?.ready.then(() => live && measure());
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
      live = false;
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
        {/* The bleed: the window's width (--page-w, set from clientWidth; the container's width until then), centred
            on the container so Today stays on its axis; the line ends reach its sides, where the canvases fade into
            the ground over the last 5 percent (16px to 96px). From 1024px it is the stage: placed at the top of the
            hero (the nearest positioned ancestor, hero.tsx), behind the intro, `--stage-h` tall, fading at its top
            and bottom too, with the labels along its bottom edge. */}
        <div
          ref={bleed}
          className="ml-[calc(50%-var(--knot-w)/2)] w-(--knot-w) [--knot-w:var(--page-w,100%)] lg:absolute lg:top-0 lg:left-[calc(50%-var(--knot-w)/2)] lg:ml-0 lg:h-(--stage-h)"
        >
          <div
            ref={box}
            className="relative h-[320px] [--edge:clamp(16px,5%,96px)] [mask-image:linear-gradient(90deg,transparent,#000_var(--edge),#000_calc(100%-var(--edge)),transparent)] sm:h-[440px] lg:h-full lg:[mask-composite:intersect] lg:[mask-image:linear-gradient(90deg,transparent,#000_var(--edge),#000_calc(100%-var(--edge)),transparent),linear-gradient(180deg,transparent,#000_32px,#000_calc(100%-24px),transparent)]"
          >
            <canvas ref={main} role="img" aria-label={label} className="absolute inset-0 size-full" />
            <canvas ref={overlay} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
          </div>
          <p
            ref={labels}
            aria-hidden
            className="mt-2 grid grid-cols-[1fr_auto_1fr] gap-4 px-gutter type-caption text-muted-foreground lg:absolute lg:inset-x-0 lg:bottom-0 lg:mt-0 lg:pb-4"
          >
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
