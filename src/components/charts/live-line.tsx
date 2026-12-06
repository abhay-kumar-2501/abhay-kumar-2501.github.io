"use client";

import {
  useCallback,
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
  LIVELINE_SERIES_LABEL_FONT,
  livelineColorMap,
  measureLivelineText,
  type CanvasAdapterOptions,
} from "./liveline-canvas";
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
 * - Theme: maps the site theme to Liveline's 'light' | 'dark' and resolves series colours from CSS tokens.
 * - Type and colour: installs the canvas adapter (./liveline-canvas.ts): site font, 13px minimum, token greys,
 *   solid gridlines, optional removal of the left-edge fade.
 * - Built-in tooltip text is off by default (`tooltip={false}`): Liveline interpolates between points and its
 *   read-out fades out near the newest point, so callers render an exact read-out in DOM from `onHover`.
 *   The crosshair line and dots still draw.
 * - Liveline's series toggle chips (DOM buttons it adds above multi-series charts) are hidden; legends are the
 *   caller's job, in DOM, with real text.
 * - Accessibility (Liveline has none): role="img" + aria-label on the plot, plus an optional visually hidden
 *   description (a summary or a <table> of the plotted data).
 *
 * Usage:
 *   <LiveLine height={280} ariaLabel="Growth of $1, 2024–26" window={30}
 *     series={[{ id: "bh", label: "Buy & hold", color: "--series-1", data, value }]} />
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
  ref?: Ref<LiveLineHandle>;
};

/** Hidden-chip and font rules for Liveline's own DOM. Inline <style> is allowed by the site CSP. */
const LIVELINE_CSS = `
.ak-liveline > div:not(:last-child) { display: none !important; }
.ak-liveline span { font-family: inherit !important; }
`;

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
  grid = true,
  scrub = true,
  pulse = true,
  edgeFade = true,
  tooltip = false,
  emptyText,
  exaggerate,
  className,
  children,
  ref,
}: LiveLineProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const autoInView = useInView(boxRef);
  const mounted = active ?? autoInView;
  const reduced = useReducedMotion();
  const { colors, theme } = useChartColors();
  const [fontFamily, setFontFamily] = useState<string>("system-ui, sans-serif");

  // The adapter reads options through a ref, so theme/font changes apply on the next frame.
  const adapterOpts = useRef<CanvasAdapterOptions>({
    fontFamily,
    colorMap: new Map(),
    edgeFade,
    minFontPx: 13,
  });
  useLayoutEffect(() => {
    adapterOpts.current = { fontFamily, edgeFade, minFontPx: 13, colorMap: livelineColorMapFor(colors) };
  }, [fontFamily, edgeFade, colors]);

  // Install the adapter on each new canvas, before Liveline's first frame (its loop starts in a rAF).
  useLayoutEffect(() => {
    if (!mounted) return;
    const el = plotRef.current;
    if (!el) return;
    const ff = getComputedStyle(el).fontFamily;
    if (ff && ff !== fontFamily) setFontFamily(ff);
    const canvas = el.querySelector("canvas");
    if (!canvas) return;
    return adaptLivelineCanvas(canvas, () => adapterOpts.current);
  }, [mounted, instanceKey, fontFamily]);

  const container = () => plotRef.current?.querySelector("canvas")?.parentElement ?? null;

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
        className="relative"
        style={{ height }}
      >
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
            padding={padding}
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

/**
 * Mirror of Liveline's horizontal layout (multi-series mode, no badge), for callers that must place something
 * at a given time: keyboard scrubbing, or a check that an overlay would line up.
 *   chartW = width − pad.left − pad.right − labelReserve,  labelReserve = max(0, widest tip label − 2)
 *   rightEdge = now + window × 0.015,  leftEdge = rightEdge − window
 */
export function useLivelineGeometry(fontFamily?: string) {
  return useCallback(
    (args: { width: number; padding: Required<Padding>; labels: (string | undefined)[]; window: number }) => {
      const ff =
        fontFamily ?? (typeof document !== "undefined" ? getComputedStyle(document.body).fontFamily : "sans-serif");
      let widest = 0;
      for (const l of args.labels) {
        if (!l) continue;
        widest = Math.max(widest, measureLivelineText(l, LIVELINE_SERIES_LABEL_FONT, { fontFamily: ff, minFontPx: 13 }));
      }
      const labelReserve = Math.max(0, widest - 2);
      const chartW = args.width - args.padding.left - args.padding.right - labelReserve;
      return {
        labelReserve,
        chartW,
        toX: (t: number, now: number) => {
          const right = now + args.window * 0.015;
          const left = right - args.window;
          return args.padding.left + ((t - left) / args.window) * chartW;
        },
      };
    },
    [fontFamily],
  );
}

/** Liveline's default paddings for a grid-on, badge-off chart. */
export const LIVELINE_DEFAULT_PADDING: Required<Padding> = { top: 12, right: 54, bottom: 28, left: 12 };
