"use client";

import { ArrowClockwise } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { prefersReducedMotion, subscribeReducedMotion } from "@/components/charts/motion-gate";
import { Button } from "@/components/ui/button";

import { KnotView, type Frame, type Rect } from "./knot-view";

/**
 * The knot's client part (hero-knot.tsx places it): a figure with the two canvases (knot-view.ts draws them), the
 * three labels and the figcaption: the server-rendered fine print (`caption`), then one row with "Draw again" (a ghost
 * button, ArrowClockwise, floated so the native "Read more" disclosure, `more`, sits beside it and opens below it). A
 * press scrolls the stage into view when less than half of it is on screen and says "New lines drawn." in a polite
 * live region. From 1024px the box is the hero's whole first screen (the stage, `--stage-h`, set by hero.tsx) behind the
 * intro, with the labels along its bottom; below that it sits under the intro, the labels under it. Either way it
 * spans the window edge to edge. The view is told the box's size and its frame (`Frame`: the room the labels take at
 * the bottom when they sit inside the box, and the intro, `[data-knot-clear]` in the same `[data-knot-stage]`: its
 * name and paragraph soften the drawing under them, its button and links (`[data-knot-solid]`) cut it out, and Today
 * keeps clear of both; re-measured when either resizes and when the fonts load; a resolution media
 * query re-sizes the bitmaps when devicePixelRatio changes, such as moving the window to another screen), whether it
 * is on screen and at least half in view (an IntersectionObserver: the build starts the
 * first time it is half in view), whether the tab is visible, the reduced-motion preference and theme flips (a
 * MutationObserver on `data-theme`, so the redraw lands before the next paint). Everything is removed on unmount.
 */
export function KnotCanvas({ label, caption, more }: { label: string; caption: ReactNode; more: ReactNode }) {
  const bleed = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLParagraphElement>(null);
  const main = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const view = useRef<KnotView | null>(null);
  const [said, setSaid] = useState("");

  const drawAgain = () => {
    view.current?.again();
    const stage = bleed.current;
    if (stage) {
      const r = stage.getBoundingClientRect();
      const seen = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
      if (seen < r.height / 2) stage.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
    }
    // Cleared first, so a second press is announced again (a timer, not a frame: it must run in a background tab too).
    setSaid("");
    window.setTimeout(() => setSaid("New lines drawn."), 100);
  };

  useEffect(() => {
    const el = box.current;
    const wide = bleed.current;
    const marks = labels.current;
    if (!el || !wide || !marks || !main.current || !overlay.current) return;
    const intro = wide.closest("[data-knot-stage]")?.querySelector<HTMLElement>("[data-knot-clear]") ?? null;
    const root = document.documentElement;
    // The page's width without a classic scrollbar (clientWidth), so the bleed never causes a sideways scroll. The
    // bleed stays invisible until then: at the container's width its labels would sit in the wrong place and jump.
    // It is shown a frame after its first widening, so the move happens while it is hidden and is no layout shift.
    const fit = () => {
      wide.style.setProperty("--page-w", `${root.clientWidth}px`);
      if (!("fit" in wide.dataset)) requestAnimationFrame(() => (wide.dataset.fit = ""));
    };
    fit();
    const v = new KnotView(main.current, overlay.current, prefersReducedMotion());
    view.current = v;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const frame: Frame = { top: 10, bottom: 10, clear: [] };
      const box = (b: DOMRect): Rect => ({ x0: b.left - r.left, y0: b.top - r.top, x1: b.right - r.left, y1: b.bottom - r.top });
      const union = (a: Rect, b: Rect): Rect => ({
        x0: Math.min(a.x0, b.x0),
        y0: Math.min(a.y0, b.y0),
        x1: Math.max(a.x1, b.x1),
        y1: Math.max(a.y1, b.y1),
      });
      // The labels inside the box (from 1024px): their strip stays free, with 16px to spare.
      const m = marks.getBoundingClientRect();
      if (m.top < r.bottom && m.bottom > r.top) frame.bottom = Math.max(10, r.bottom - m.top + 16);
      const t = intro?.getBoundingClientRect();
      if (intro && t && t.width > 0) {
        // The name and the paragraph as one block (their text, not their full-width boxes), which softens the drawing
        // under it; the button and the links, which cut it out.
        let block: Rect | null = null;
        for (const e of intro.querySelectorAll("h1, p")) {
          if (e.closest("[data-knot-solid]")) continue;
          const range = document.createRange();
          range.selectNodeContents(e);
          const b = range.getBoundingClientRect();
          if (b.width) block = block ? union(block, box(b)) : box(b);
        }
        // The action row's controls, one zone per visual row (the button and the links side by side from 640px).
        const solid: Rect[] = [];
        for (const e of intro.querySelectorAll("[data-knot-solid] a, [data-knot-solid] button")) {
          const z = box(e.getBoundingClientRect());
          const i = solid.findIndex((o) => o.y0 < z.y1 && o.y1 > z.y0);
          if (i >= 0) solid[i] = union(solid[i], z);
          else solid.push(z);
        }
        frame.clear = [...(block ? [{ ...block, soft: true }] : []), ...solid];
        if (t.top >= r.top) {
          // From 1024px the intro sits on the drawing: room under the faded top, and Today 48 to 52 percent down.
          frame.top = 24;
          frame.aim = [0.48, 0.52];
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
            on the container so Today stays on its axis; invisible until --page-w is set, so nothing in it jumps (or
            counts as a layout shift) when it widens; the line ends reach its sides, where the canvases fade into
            the ground over the last 5 percent (16px to 96px). From 1024px it is the stage: placed at the top of the
            hero (the nearest positioned ancestor, hero.tsx), behind the intro, `--stage-h` tall, fading at its top
            and bottom too, with the labels along its bottom edge. */}
        <div
          ref={bleed}
          className="ml-[calc(50%-var(--knot-w)/2)] w-(--knot-w) not-data-fit:invisible [--knot-w:var(--page-w,100%)] lg:absolute lg:top-0 lg:left-[calc(50%-var(--knot-w)/2)] lg:ml-0 lg:h-(--stage-h)"
        >
          <div
            ref={box}
            className="relative h-[320px] [--edge:clamp(16px,5%,96px)] [mask-image:linear-gradient(90deg,transparent,#000_var(--edge),#000_calc(100%-var(--edge)),transparent)] sm:h-[496px] lg:h-full lg:[mask-composite:intersect] lg:[mask-image:linear-gradient(90deg,transparent,#000_var(--edge),#000_calc(100%-var(--edge)),transparent),linear-gradient(180deg,transparent,#000_32px,#000_calc(100%-24px),transparent)]"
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
        <figcaption className="mt-6 max-w-measure type-small text-muted-foreground">
          {caption}
          <div className="mt-1 flow-root">
            <Button variant="ghost" data-print="hide" onClick={drawAgain} className="float-left mr-6 -ml-1 h-11">
              <ArrowClockwise weight="bold" aria-hidden />
              Draw again
            </Button>
            {more}
          </div>
        </figcaption>
      </figure>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </>
  );
}
