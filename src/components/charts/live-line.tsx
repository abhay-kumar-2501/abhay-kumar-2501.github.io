"use client";

import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { Liveline, type HoverPoint, type LivelinePoint, type Padding, type ReferenceLine } from "liveline";

import { cn } from "@/lib/utils";

import {
  adaptLivelineCanvas,
  chartFontFamily,
  chartMinFontPx,
  livelineColorMap,
  type CanvasAdapterOptions,
} from "./liveline-canvas";
import { MotionGate } from "./motion-gate";
import { useChartColors, type ChartColors, type ChartToken } from "./use-chart-colors";
import { useInView } from "./use-in-view";
import { useReducedMotion } from "./use-reduced-motion";

/**
 * LiveLine: the one client wrapper every Liveline chart on the site goes through.
 *
 * - Sizing: Liveline fills its parent, so this gives it a box of the required `height`.
 * - Mounting: the canvas exists only while the chart is in or near the viewport (Liveline's draw loop repaints
 *   every frame forever, even when nothing moves). Pass `active` to control mounting yourself. When the tab is
 *   hidden Liveline's own loop stops (it checks document.hidden every frame) and restarts on return.
 * - No entrance motion: every fresh Liveline instance draws its first frame finished (see ./motion-gate.ts),
 *   and the adapter draws axis labels at rest during a short settle window. Pass `gate` when a parent owns
 *   the timing (ReplayLine does, to keep its clock in step); otherwise LiveLine holds its own gate.
 * - Theme: maps the site theme to Liveline's 'light' | 'dark' and resolves series colours from CSS tokens.
 * - Type and colour: installs the canvas adapter (./liveline-canvas.ts): site font, 13px minimum, token greys,
 *   solid gridlines, optional removal of the left-edge fade.
 * - Built-in tooltip text is off by default (`tooltip={false}`): Liveline interpolates between points and its
 *   read-out fades out near the newest point, so callers render an exact read-out in DOM from `onHover`.
 *   The crosshair line and dots still draw.
 * - Liveline's series toggle chips (DOM buttons it adds above multi-series charts) are hidden; legends are the
 *   caller's job, in DOM, with real text.
 * - Touch: Liveline cancels every one-finger touchmove (a non-passive listener on its container that always calls
 *   preventDefault), which blocks page scrolling on phones. The plot box has `touch-action: pan-y` and a
 *   capture-phase touch listener on an ancestor of Liveline's container: a gesture that starts out mostly
 *   vertical is stopped there (stopPropagation), so Liveline's handler never runs, nothing calls preventDefault
 *   and the page scrolls; a horizontal drag passes through and scrubs as before.
 * - Still frames: `capture()` (via ref) copies the canvas into a still canvas shown while Liveline is unmounted,
 *   so a finished chart costs nothing per frame. When Liveline mounts again the still stays underneath until
 *   the fresh instance has painted its first frame.
 * - Accessibility (Liveline has none): role="img" + aria-label on the plot, plus an optional visually hidden
 *   description (a summary or a <table> of the plotted data).
 *
 * Usage:
 *   <LiveLine height={280} ariaLabel="Growth of $1, 2024 to 2026" window={30}
 *     series={[{ id: "bh", label: "Buy and hold", color: "--series-1", data, value }]} />
 */

export type LiveLineSeries = {
  id: string;
  /** Drawn at the line's tip by Liveline (multi-series mode), in the series colour. */
  label?: string;
  /** A chart token ("--series-2") or a concrete hex / rgb() colour. */
  color: ChartToken | (string & {});
  data: LivelinePoint[];
  /** Latest value; Liveline eases the tip toward it. Normally the last point's value. */
  value: number;
};

export type LiveLineHandle = {
  /** Move Liveline's crosshair to x (px from the plot container's left edge), e.g. for keyboard scrubbing. */
  scrubTo: (x: number) => void;
  /** Hide the crosshair. */
  clearScrub: () => void;
  /** Width of the plot container in px (0 before mount). */
  width: () => number;
  /**
   * Copy the current frame into a still canvas kept in the same box, so the caller can unmount Liveline (stop
   * its draw loop) while the chart looks exactly the same. Returns false if there was nothing to copy.
   */
  capture: () => boolean;
};

export type LiveLineProps = {
  series: LiveLineSeries[];
  /** Height of the plot box (px or any CSS length). Required: Liveline fills its parent. */
  height: number | string;
  /** Accessible name of the chart image. */
  ariaLabel: string;
  /** Visually hidden long description: a sentence or a <table> of the plotted data. */
  description?: ReactNode;
  /** Visible seconds (Liveline's `window`). */
  window: number;
  paused?: boolean;
  /** Controlled mounting. Default: mounted while in or within 200px of the viewport. */
  active?: boolean;
  /** Change to remount the Liveline instance (fresh internal state). */
  instanceKey?: string | number;
  referenceLine?: ReferenceLine;
  formatValue?: (v: number) => string;
  formatTime?: (t: number) => string;
  onHover?: (p: HoverPoint | null) => void;
  /** Liveline lerpSpeed (0.08 default). Keep ≤ 0.8: its adaptive boost would push the factor past 1. */
  lerpSpeed?: number;
  padding?: Padding;
  /** Width Liveline reserves right of the plot for end labels (gridlines and reference lines stop before it). */
  labelReserve?: number;
  /** Shared no-motion gate (see ./motion-gate.ts). Without one, LiveLine holds its own on each mount. */
  gate?: MotionGate;
  grid?: boolean;
  scrub?: boolean;
  pulse?: boolean;
  /** Keep Liveline's left-edge fade. Default true (live data); false for finished historical series. */
  edgeFade?: boolean;
  /** Show Liveline's own tooltip text. Default false (see above). */
  tooltip?: boolean;
  emptyText?: string;
  exaggerate?: boolean;
  className?: string;
  /** Rendered over the plot box (absolutely positioned children). */
  children?: ReactNode;
  /** The plot box changed size (the still frame, if shown, is hidden: it holds the old size's bitmap). */
  onResize?: () => void;
  ref?: Ref<LiveLineHandle>;
};

/** Hidden-chip and font rules for Liveline's own DOM. Inline <style> is allowed by the site CSP. */
const LIVELINE_CSS = `
.ak-liveline > div:not(:last-child) { display: none !important; }
.ak-liveline span { font-family: inherit !important; }
`;

/** Liveline's paddings for a grid-on, badge-off chart (what it uses for any side not passed). */
const LIVELINE_PADDING = { top: 12, right: 54, bottom: 28, left: 12 };

/** How long after a mount axis labels are drawn at rest (Liveline's own label fades settle within it). */
export const LIVELINE_SETTLE_MS = 700;

function resolveColor(color: string, colors: ChartColors): string {
  return color.startsWith("--") ? (colors[color as ChartToken] ?? color) : color;
}

/** Off-canvas tooltip offset: Liveline draws its tooltip text at pad.top + tooltipY + 10. */
const TOOLTIP_OFF = 100000;

export function LiveLine({
  series,
  height,
  ariaLabel,
  description,
  window: windowSecs,
  paused = false,
  active,
  instanceKey,
  referenceLine,
  formatValue,
  formatTime,
  onHover,
  lerpSpeed,
  padding,
  labelReserve = 0,
  gate: sharedGate,
  grid = true,
  scrub = true,
  pulse = true,
  edgeFade = true,
  tooltip = false,
  emptyText,
  exaggerate,
  className,
  children,
  onResize,
  ref,
}: LiveLineProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const autoInView = useInView(boxRef);
  const mounted = active ?? autoInView;
  const reduced = useReducedMotion();
  const { colors, theme } = useChartColors();
  // Canvas text is always the site's sans (charts and labels), whatever the figure around it inherits.
  const [fontFamily] = useState(chartFontFamily);
  const minFontPx = useChartMinFontPx();

  // The adapter reads options through a ref, so theme/font changes apply on the next frame.
  const fullPadding = useMemo(
    () => ({ ...LIVELINE_PADDING, ...padding }),
    // Compare by value: callers may pass a fresh object each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [padding?.top, padding?.right, padding?.bottom, padding?.left],
  );
  const adapterOpts = useRef<CanvasAdapterOptions>({
    fontFamily,
    colorMap: new Map(),
    edgeFade,
    minFontPx,
  });
  const settleUntil = useRef(0);
  const labelKey = series.map((s) => s.label ?? "").join("\n");
  const endLabels = useMemo(() => new Set(labelKey.split("\n").filter(Boolean)), [labelKey]);
  useLayoutEffect(() => {
    adapterOpts.current = {
      fontFamily,
      edgeFade,
      minFontPx,
      colorMap: livelineColorMapFor(colors),
      padding: fullPadding,
      labelReserve,
      settleUntil: settleUntil.current,
      endLabels,
    };
  }, [fontFamily, minFontPx, edgeFade, colors, fullPadding, labelReserve, endLabels]);

  // Own gate when no parent shares one: hold before Liveline's mount effects, release after its first frames.
  const [ownGate] = useState(() => (sharedGate ? null : new MotionGate()));
  useLayoutEffect(() => {
    if (mounted && ownGate) ownGate.hold();
  }, [mounted, instanceKey, ownGate]);
  useEffect(() => {
    if (mounted && ownGate) return ownGate.releaseAfterPaint();
  }, [mounted, instanceKey, ownGate]);
  useEffect(() => () => ownGate?.dispose(), [ownGate]);

  // Install the adapter on each new canvas, before Liveline's first frame (its loop starts in a rAF).
  useLayoutEffect(() => {
    if (!mounted) return;
    const el = plotRef.current;
    if (!el) return;
    settleUntil.current = performance.now() + LIVELINE_SETTLE_MS;
    adapterOpts.current = { ...adapterOpts.current, settleUntil: settleUntil.current };
    const canvas = el.querySelector<HTMLCanvasElement>("canvas:not([data-still])");
    if (!canvas) return;
    return adaptLivelineCanvas(canvas, () => adapterOpts.current);
  }, [mounted, instanceKey, fontFamily]);

  const container = () => plotRef.current?.querySelector("canvas:not([data-still])")?.parentElement ?? null;

  /* Touch: let vertical swipes scroll the page (see the header). */
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    let start: { x: number; y: number } | null = null;
    let vertical: boolean | null = null;
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      vertical = null;
      // Liveline's touchstart only places the crosshair; wait until the direction is known.
      e.stopPropagation();
    };
    const onMove = (e: TouchEvent) => {
      if (!start || e.touches.length !== 1) return;
      if (vertical === null) {
        const dx = Math.abs(e.touches[0].clientX - start.x);
        const dy = Math.abs(e.touches[0].clientY - start.y);
        if (dx < 4 && dy < 4) {
          e.stopPropagation();
          return;
        }
        vertical = dy > dx;
      }
      if (vertical) e.stopPropagation();
    };
    const onEnd = () => {
      start = null;
      vertical = null;
    };
    const opts = { capture: true, passive: true } as const;
    el.addEventListener("touchstart", onStart, opts);
    el.addEventListener("touchmove", onMove, opts);
    el.addEventListener("touchend", onEnd, opts);
    el.addEventListener("touchcancel", onEnd, opts);
    return () => {
      el.removeEventListener("touchstart", onStart, opts);
      el.removeEventListener("touchmove", onMove, opts);
      el.removeEventListener("touchend", onEnd, opts);
      el.removeEventListener("touchcancel", onEnd, opts);
    };
  }, []);

  /* Still frame: shown while Liveline is unmounted. It sits under Liveline's (transparent) canvas until the
     fresh instance has painted its first frames, then it is hidden. */
  const stillRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!mounted) return;
    let left = 3;
    let raf = 0;
    const tick = () => {
      if (--left > 0) raf = requestAnimationFrame(tick);
      else if (stillRef.current) stillRef.current.style.visibility = "hidden";
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mounted, instanceKey]);

  /* Resize: a still frame is a bitmap of the old size, stretched to the new box. Hide it and tell the caller,
     which mounts Liveline again (it sizes its canvas to the box) and can capture a fresh still later. */
  const onResizeRef = useRef(onResize);
  useLayoutEffect(() => {
    onResizeRef.current = onResize;
  });
  useEffect(() => {
    const el = plotRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let size: { w: number; h: number } | null = null;
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      const changed = size !== null && (Math.abs(w - size.w) >= 0.5 || Math.abs(h - size.h) >= 0.5);
      size = { w, h };
      if (!changed) return;
      if (stillRef.current) stillRef.current.style.visibility = "hidden";
      onResizeRef.current?.();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      scrubTo(x: number) {
        const c = container();
        if (!c) return;
        const r = c.getBoundingClientRect();
        c.dispatchEvent(new MouseEvent("mousemove", { clientX: r.left + x, clientY: r.top + r.height / 2 }));
      },
      clearScrub() {
        container()?.dispatchEvent(new MouseEvent("mouseleave"));
      },
      width() {
        return plotRef.current?.getBoundingClientRect().width ?? 0;
      },
      capture() {
        const src = plotRef.current?.querySelector<HTMLCanvasElement>("canvas:not([data-still])");
        const dst = stillRef.current;
        // Only a canvas Liveline has sized and drawn (it sets the CSS size when it paints) is worth keeping.
        if (!src || !dst || !src.width || !src.height || !src.style.width) return false;
        dst.width = src.width;
        dst.height = src.height;
        const ctx = dst.getContext("2d");
        if (!ctx) return false;
        ctx.clearRect(0, 0, dst.width, dst.height);
        ctx.drawImage(src, 0, 0);
        dst.style.visibility = "visible";
        return true;
      },
    }),
    [],
  );

  const resolvedSeries = useMemo(
    () => series.map((s) => ({ ...s, color: resolveColor(s.color, colors) })),
    [series, colors],
  );

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <style href="ak-liveline" precedence="default">
        {LIVELINE_CSS}
      </style>
      <div
        ref={plotRef}
        role="img"
        aria-label={ariaLabel}
        className="relative touch-pan-y"
        style={{ height }}
      >
        <canvas
          ref={stillRef}
          data-still
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full"
          style={{ visibility: "hidden" }}
        />
        <div className="ak-liveline absolute inset-0">
        {mounted ? (
          <Liveline
            key={instanceKey}
            data={[]}
            value={0}
            series={resolvedSeries}
            theme={theme}
            window={windowSecs}
            paused={paused}
            grid={grid}
            scrub={scrub}
            pulse={pulse && !reduced}
            referenceLine={referenceLine}
            formatValue={formatValue}
            formatTime={formatTime}
            onHover={onHover}
            lerpSpeed={lerpSpeed}
            padding={fullPadding}
            tooltipY={tooltip ? undefined : TOOLTIP_OFF}
            tooltipOutline={tooltip}
            emptyText={emptyText}
            exaggerate={exaggerate}
            badge={false}
            momentum={false}
            fill={false}
          />
        ) : null}
        </div>
        {children}
      </div>
      {description ? <div className="sr-only">{description}</div> : null}
    </div>
  );
}

/** Canvas text size floor (chartMinFontPx), kept current when the viewport crosses the 640px breakpoint. */
export function useChartMinFontPx(): number {
  const [px, setPx] = useState(chartMinFontPx);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const update = () => setPx(chartMinFontPx());
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return px;
}

const mapCache = new WeakMap<ChartColors, Map<string, string>>();
function livelineColorMapFor(c: ChartColors) {
  let m = mapCache.get(c);
  if (!m) {
    m = livelineColorMap({
      grid: c["--grid"],
      subtle: c["--text-subtle"],
      annotation: c["--annotation"],
      muted: c["--muted-foreground"],
      foreground: c["--foreground"],
      background: c["--background"],
      border: c["--border"],
      raised: c["--surface-raised"],
    });
    mapCache.set(c, m);
  }
  return m;
}
