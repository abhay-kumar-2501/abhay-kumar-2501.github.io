"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ArrowCounterClockwise, Pause, Play } from "@phosphor-icons/react";
import { AxisBottom } from "@visx/axis";
import { useParentSize } from "@visx/responsive";
import { scaleUtc } from "@visx/scale";
import type { HoverPoint, Padding, ReferenceLine } from "liveline";

import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/sentiment-format";
import { cn } from "@/lib/utils";

import { chartFontFamily, LIVELINE_SERIES_LABEL_FONT, measureLivelineText } from "./liveline-canvas";
import { clockPoint, LivelineClock, PAUSE_EASE_SECONDS } from "./liveline-clock";
import { LiveLine, useChartMinFontPx, type LiveLineHandle } from "./live-line";
import { MotionGate } from "./motion-gate";
import { useChartColors, type ChartToken } from "./use-chart-colors";
import { useInView } from "./use-in-view";
import { useReducedMotion } from "./use-reduced-motion";

/**
 * ReplayLine: plays a recorded series through Liveline as if it were arriving live, then holds on the complete
 * series with the whole window in view.
 *
 * How it maps history onto Liveline's wall-clock axis (verified in the browser):
 * - Calendar time is mapped linearly onto replay seconds (by date, not by row index, so gaps such as weekends
 *   keep their true width): r(date) = (date − start) × duration / (end − preloadUntil).
 * - Each point is drawn at clock.anchor() + r (see ./liveline-clock.ts), so pausing, resuming, scrolling away and
 *   hidden tabs never shift the data against Liveline's axis.
 * - `window` is fixed at the full span (plus Liveline's 1.5% right buffer). A window that grows every frame
 *   does not work: each change restarts Liveline's 750 ms window ease from the current value, so the window
 *   never moves.
 * - The hold is Liveline's own `paused`, set one pause-ease (≈0.13 s) before the end, then the playback
 *   position is snapped to the exact end once the axis has stopped, so the last point sits exactly at the
 *   right edge and nothing keeps scrolling.
 * - The time axis is a visx axis under the plots, not Liveline's: Liveline ticks fall at round numbers of
 *   synthetic seconds, which are arbitrary calendar days. Its scale is the same mapping Liveline uses
 *   (left edge = position − 98.5% of the window, right edge = position + 1.5%), so its month and year ticks
 *   ("2024", "Apr", "Jul") sit exactly under the data, and it follows the playback position while playing.
 *   Liveline's own time labels are pushed off the canvas (bottom padding 0).
 * - Read-outs are exact rows (nearest point), rendered in DOM; Liveline's own tooltip interpolates between
 *   points and fades out near the newest one, so it is turned off (the crosshair still draws).
 * - No entrance motion: each Liveline instance (on mount, after a still, on a new timeline and on Replay)
 *   paints its first frame finished, coloured and in range (./motion-gate.ts); the clock follows the same gate.
 *   A new timeline (step change) keeps this component and its panels, and refreshes the Liveline instances,
 *   because Liveline freezes a copy of the data while paused and would keep drawing the old step.
 * - Reduced motion: the complete series is shown at once, no streaming, no controls.
 * - `autoPlay={false}`: starts held on the complete series; Play replays it.
 * - Idle: once held, settled and untouched (no pointer over the plots, scrubber not focused), each panel's frame
 *   is copied to a still canvas (LiveLine `capture()`) and Liveline is unmounted, so nothing runs per frame.
 *   Pointer enter, focus, Play/Replay, a theme change or a resize of the plot mount it again.
 */

export type ReplayPoint = { date: Date; value: number };

export type ReplaySeries = {
  id: string;
  label: string;
  /** Chart token ("--series-2") or concrete colour. */
  color: ChartToken | (string & {});
  points: readonly ReplayPoint[];
};

export type ReplayPanel = {
  id: string;
  series: ReplaySeries[];
  height: number;
  ariaLabel: string;
  referenceLine?: ReferenceLine;
  /** Y-axis label format (Liveline grid labels). */
  formatValue?: (v: number) => string;
  /** Shown by Liveline while this panel has fewer than two points. */
  emptyText?: string;
};

export type ReplayStatus = "playing" | "paused" | "held";

export type ReplayReadoutEntry = {
  panelId: string;
  id: string;
  label: string;
  color: string;
  /** Exact value of the nearest point at or before the read-out date (null if none within 7 days). */
  value: number | null;
};

export type ReplayReadout = {
  /** Date of the row read out (exact data date). */
  date: Date | null;
  /** "hover": pointer or keyboard on a date; "latest": the newest revealed point. */
  mode: "hover" | "latest";
  entries: ReplayReadoutEntry[];
  status: ReplayStatus;
};

export type ReplayLineProps = {
  /** One or more stacked panels sharing the time axis (first = main). */
  panels: ReplayPanel[];
  /** Start / end of the window (defaults: first and last date across all series). */
  start?: Date;
  end?: Date;
  /** Show everything up to this date at once and stream the rest. */
  preloadUntil?: Date;
  /** Seconds the streamed part takes (default 7). */
  duration?: number;
  /** Start when first scrolled into view (default true). */
  autoPlay?: boolean;
  /** Play/Pause and Replay buttons (default true; never shown under reduced motion). */
  controls?: boolean;
  /** Read-out value format (default: two decimals). */
  formatReadout?: (value: number, seriesId: string) => string;
  /** Replace the default read-out row (legend with live values). */
  renderReadout?: (r: ReplayReadout) => ReactNode;
  /** Text for the keyboard scrubber's aria-valuetext (default built from the read-out). */
  describeReadout?: (r: ReplayReadout) => string;
  onStatusChange?: (s: ReplayStatus) => void;
  /** Visually hidden description (summary or data table) for screen readers. */
  description?: ReactNode;
  /** Gap between panels in px (default 12). */
  gap?: number;
  className?: string;
};

const blankTime = () => "";
// right: Liveline draws y labels at width - right + 8; the extra room keeps them clear of the end labels.
// top: room for the top y label. bottom: 0, so Liveline's own time labels fall off the canvas (see header).
const BASE_PADDING: Required<Padding> = { top: 22, right: 66, bottom: 0, left: 4 };
const DAY = 86_400_000;
/** Liveline keeps this share of the window right of "now" (multi-series, no badge). */
const RIGHT_BUFFER = 0.015;

type Prepared = {
  panelId: string;
  series: ReplaySeries;
  /** Replay-second offset of each point. */
  r: number[];
  values: number[];
  dates: Date[];
};

function upperBound(arr: number[], x: number) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function nearestBefore(dates: Date[], count: number, t: number, tolerance = 7 * DAY) {
  // last index < count with date <= t (+12h slack), within tolerance
  let lo = 0;
  let hi = count - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (dates[mid].getTime() <= t + DAY / 2) {
      best = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (best < 0 || t - dates[best].getTime() > tolerance) return -1;
  return best;
}

export function ReplayLine({
  panels,
  start,
  end,
  preloadUntil,
  duration = 7,
  autoPlay = true,
  controls = true,
  formatReadout = (v) => v.toFixed(2),
  renderReadout,
  describeReadout,
  onStatusChange,
  description,
  gap = 12,
  className,
}: ReplayLineProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef);
  const reduced = useReducedMotion();
  const { colors } = useChartColors();

  /* ---------------- timeline */
  const timeline = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const p of panels)
      for (const s of p.series)
        for (const pt of s.points) {
          const t = pt.date.getTime();
          if (t < min) min = t;
          if (t > max) max = t;
        }
    const t0 = start?.getTime() ?? min;
    const t1 = end?.getTime() ?? max;
    const tp = Math.min(Math.max(preloadUntil?.getTime() ?? t0, t0), t1);
    // Nothing left to stream (preloadUntil >= end): show it all at once, on the same scale a replay would use.
    const isStatic = tp >= t1;
    const secPerMs = duration / Math.max(isStatic ? t1 - t0 : t1 - tp, 1);
    const total = (t1 - t0) * secPerMs;
    const prepared: Prepared[][] = panels.map((p) =>
      p.series.map((s) => {
        const pts = s.points.filter((pt) => pt.date.getTime() >= t0 && pt.date.getTime() <= t1);
        return {
          panelId: p.id,
          series: s,
          r: pts.map((pt) => (pt.date.getTime() - t0) * secPerMs),
          values: pts.map((pt) => pt.value),
          dates: pts.map((pt) => pt.date),
        };
      }),
    );
    // Liveline needs two points before it draws a line: never start below the main series' second point.
    const main = prepared[0]?.[0];
    const minStart = main && main.r.length > 1 ? main.r[1] + 1e-6 : 0;
    const e0 = Math.min(Math.max((tp - t0) * secPerMs, minStart), total);
    // Full span visible at the end: Liveline keeps 1.5% of the window right of "now" (multi-series, no badge).
    const windowSecs = Math.max(total, 0.5) / 0.985 * 1.004;
    return { t0, t1, secPerMs, total, e0, windowSecs, prepared, isStatic };
  }, [panels, start, end, preloadUntil, duration]);

  /* ---------------- clock & status */
  const [gate] = useState(() => new MotionGate());
  const [clock] = useState(() => {
    const c = new LivelineClock();
    c.follow(() => gate.snapping);
    return c;
  });
  useEffect(() => () => gate.dispose(), [gate]);

  const initialStatus = (): ReplayStatus => (timeline.isStatic || !autoPlay ? "held" : "playing");
  const initialCounts = () =>
    timeline.prepared.map((p) =>
      p.map((s) => (timeline.isStatic || !autoPlay ? s.r.length : upperBound(s.r, timeline.e0))),
    );
  const [statusState, setStatus] = useState<ReplayStatus>(initialStatus);
  const [instance, setInstance] = useState(0);
  const [countsState, setCounts] = useState<number[][]>(initialCounts);

  // Still frame (see the header): Liveline is unmounted while the chart is held and idle.
  const [still, setStill] = useState(false);
  // New timeline (props changed): start over. Derived-state reset during render, no effect cascade. This
  // render still finishes before React re-renders, so it reads the fresh counts too (old ones may overrun).
  const [seenTimeline, setSeenTimeline] = useState(timeline);
  const [axisE, setAxisE] = useState(() => (initialStatus() === "held" ? timeline.total : timeline.e0));
  const stale = seenTimeline !== timeline;
  if (stale) {
    setSeenTimeline(timeline);
    setCounts(initialCounts());
    setStatus(initialStatus());
    setAxisE(initialStatus() === "held" ? timeline.total : timeline.e0);
    setInstance((n) => n + 1); // fresh Liveline instances for the new data (see header)
    setStill(false);
  }

  const revealAll = useCallback(
    () => timeline.prepared.map((p) => p.map((s) => s.r.length)),
    [timeline],
  );
  // Reduced motion: the complete series at once, held.
  const status: ReplayStatus = reduced ? "held" : statusState;
  const counts = useMemo(
    () => (reduced ? revealAll() : stale ? initialCounts() : countsState),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reduced, revealAll, countsState, stale],
  );

  const effectivePaused = status !== "playing" || !inView;

  const [hover, setHover] = useState<{ t: number; source: "pointer" | "keyboard"; index?: number } | null>(null);
  const handles = useRef<(LiveLineHandle | null)[]>([]);

  const [engaged, setEngaged] = useState({ pointer: false, focus: false });
  const [restTick, setRestTick] = useState(0);
  // A theme change needs a fresh frame.
  const [seenColors, setSeenColors] = useState(colors);
  if (seenColors !== colors) {
    setSeenColors(colors);
    setStill(false);
  }
  const isStill = still && status === "held" && !engaged.pointer && !engaged.focus;
  const mounted = inView && !isStill;

  // Points whose time follows the clock (created once per timeline).
  const clockPoints = useMemo(
    () => timeline.prepared.map((p) => p.map((s) => s.r.map((r, i) => clockPoint(clock, r, s.values[i])))),
    [timeline, clock],
  );

  useLayoutEffect(() => {
    clock.seek(timeline.e0);
  }, [timeline, clock]);
  const shownE = reduced ? timeline.total : axisE;

  useLayoutEffect(() => {
    clock.setReducedMotion(reduced);
    if (reduced) clock.seek(timeline.total);
  }, [reduced, clock, timeline]);

  // Mirror Liveline's mount (fresh pp/debt) and paused prop in the same commit Liveline sees them. The gate
  // holds the fresh instances still for their first frames, so a held chart needs no pause ease: seek to the end.
  useLayoutEffect(() => {
    if (mounted) {
      gate.hold();
      clock.mount(effectivePaused);
      if (status === "held") clock.seek(timeline.total);
    } else clock.unmount();
    // Only on (re)mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, instance, clock, gate]);
  useEffect(() => {
    if (mounted) return gate.releaseAfterPaint();
  }, [mounted, instance, gate]);

  useLayoutEffect(() => {
    clock.setPaused(effectivePaused);
  }, [effectivePaused, clock]);

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  /* ---------------- frame loop: reveal points, trigger and settle the hold */
  const countsRef = useRef(counts);
  const statusRef = useRef(status);
  useLayoutEffect(() => {
    countsRef.current = counts;
    statusRef.current = status;
  });

  useEffect(() => {
    if (!mounted) return;
    let raf = 0;
    const tick = () => {
      raf = 0;
      clock.step();
      const st = statusRef.current;
      const { total, prepared } = timeline;
      setAxisE((a) => (Math.abs(a - clock.e) > 1e-4 ? clock.e : a));
      if (st === "playing" && clock.e >= total - PAUSE_EASE_SECONDS) {
        // Reveal everything and hold: the pause ease carries the axis to the end.
        setCounts(revealAll());
        setStatus("held");
      } else if (st !== "held") {
        const next = prepared.map((p) => p.map((s) => upperBound(s.r, clock.e)));
        const cur = countsRef.current;
        if (next.some((p, i) => p.some((c, j) => c !== cur[i]?.[j]))) setCounts(next);
      }
      if (st === "held" && clock.settled()) {
        // Axis has stopped: put the end of the data exactly on it.
        if (Math.abs(clock.e - total) > 1e-4) clock.seek(total);
        setAxisE(total);
        setRestTick((n) => n + 1);
        return; // nothing moves any more
      }
      if (st === "paused" && clock.settled()) return;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mounted, status, instance, timeline, clock, revealAll]);

  /* ---------------- controls */
  const replay = useCallback(() => {
    setStill(false);
    clock.seek(timeline.e0);
    setCounts(timeline.prepared.map((p) => p.map((s) => upperBound(s.r, timeline.e0))));
    setInstance((n) => n + 1); // fresh Liveline: no pause debt, fresh reveal
    setStatus("playing");
  }, [clock, timeline]);

  const togglePlay = useCallback(() => {
    if (status === "held") replay();
    else setStatus(status === "playing" ? "paused" : "playing");
  }, [status, replay]);

  // Held, settled and nobody touching it: copy each panel to its still canvas and unmount Liveline.
  useEffect(() => {
    if (!mounted || status !== "held" || hover !== null || engaged.pointer || engaged.focus || restTick === 0) return;
    // A fresh instance paints finished, so a short pause is enough before copying the frame.
    const t = window.setTimeout(() => {
      if (!clock.settled()) return;
      const ok = handles.current.every((h) => h?.capture() ?? false);
      if (ok) setStill(true);
    }, 400);
    return () => window.clearTimeout(t);
  }, [mounted, status, hover, engaged, restTick, clock]);

  // The plot box changed size: drop the still frame (it holds the old size's bitmap) and mount Liveline again,
  // which draws at the new size. The tick restarts the idle timer above, so a fresh still is captured later.
  const onPlotResize = useCallback(() => {
    setStill(false);
    setRestTick((n) => (n === 0 ? 0 : n + 1));
  }, []);

  /* ---------------- read-out */

  const timeToDate = useCallback(
    (t: number) => timeline.t0 + (t - clock.anchor()) / timeline.secPerMs,
    [timeline, clock],
  );

  // While the keyboard drives the crosshair (synthetic mouse events), Liveline's onHover must not replace the
  // exact keyboard row with its pixel-derived time. A real pointer move hands control back.
  const keyboardOwnsRef = useRef(false);

  const onHover = useCallback(
    (p: HoverPoint | null) => {
      if (keyboardOwnsRef.current) return;
      if (!p) {
        setHover((h) => (h?.source === "pointer" ? null : h));
        return;
      }
      const main = timeline.prepared[0]?.[0];
      if (!main) return;
      const idx = nearestBefore(main.dates, countsRef.current[0][0], timeToDate(p.time), Infinity);
      const t = idx >= 0 ? main.dates[idx].getTime() : timeToDate(p.time);
      setHover((h) => (h && h.source === "pointer" && h.t === t ? h : { t, source: "pointer" }));
    },
    [timeline, timeToDate],
  );

  const readout: ReplayReadout = useMemo(() => {
    const main = timeline.prepared[0]?.[0];
    const mainCount = counts[0]?.[0] ?? 0;
    const t = hover ? hover.t : main && mainCount > 0 ? main.dates[mainCount - 1].getTime() : null;
    const entries: ReplayReadoutEntry[] = [];
    timeline.prepared.forEach((p, pi) =>
      p.forEach((s, si) => {
        const c = counts[pi]?.[si] ?? 0;
        const idx = t === null ? -1 : nearestBefore(s.dates, c, t);
        const color = s.series.color.startsWith("--")
          ? colors[s.series.color as ChartToken] ?? s.series.color
          : s.series.color;
        entries.push({ panelId: s.panelId, id: s.series.id, label: s.series.label, color, value: idx >= 0 ? s.values[idx] : null });
      }),
    );
    return { date: t === null ? null : new Date(t), mode: hover ? "hover" : "latest", entries, status };
  }, [hover, counts, timeline, colors, status]);

  const valueText =
    describeReadout?.(readout) ??
    [
      readout.date ? formatDate(readout.date) : "",
      ...readout.entries.map((e) => `${e.label} ${e.value === null ? "no data" : formatReadout(e.value, e.id)}`),
    ]
      .filter(Boolean)
      .join(", ");

  /* ---------------- geometry: equal plot widths across panels, keyboard scrub positions */
  // The canvas draws in the sans (see chartFontFamily), so measure the end labels in it too.
  const [fontFamily] = useState(chartFontFamily);
  const minFontPx = useChartMinFontPx();
  const { reserves, paddings } = useMemo(() => {
    const reserves = panels.map((p) =>
      Math.max(
        0,
        Math.max(
          0,
          ...p.series.map((s) => measureLivelineText(s.label, LIVELINE_SERIES_LABEL_FONT, { fontFamily, minFontPx })),
        ) - 2,
      ),
    );
    const maxReserve = Math.max(0, ...reserves);
    // Equal plot widths across panels; the visx time axis sits under the last one.
    const paddings = reserves.map((r) => ({ ...BASE_PADDING, right: BASE_PADDING.right + (maxReserve - r) }));
    return { reserves, paddings };
  }, [panels, fontFamily, minFontPx]);

  const scrubToIndex = useCallback(
    (idx: number) => {
      const main = timeline.prepared[0][0];
      const r = main.r[idx];
      const now = clock.now();
      const time = clock.anchor() + r;
      handles.current.forEach((h, i) => {
        if (!h) return;
        const pad = paddings[i];
        const chartW = h.width() - pad.left - pad.right - reserves[i];
        const right = now + timeline.windowSecs * RIGHT_BUFFER;
        const left = right - timeline.windowSecs;
        h.scrubTo(pad.left + ((time - left) / timeline.windowSecs) * chartW);
      });
      keyboardOwnsRef.current = true;
      setHover({ t: main.dates[idx].getTime(), source: "keyboard", index: idx });
    },
    [timeline, clock, paddings, reserves],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const main = timeline.prepared[0]?.[0];
    const count = counts[0]?.[0] ?? 0;
    if (!main || count === 0) return;
    const cur = hover?.source === "keyboard" && hover.index !== undefined ? hover.index : count - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = cur + (e.shiftKey ? 10 : 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = cur - (e.shiftKey ? 10 : 1);
    else if (e.key === "PageUp") next = cur + 20;
    else if (e.key === "PageDown") next = cur - 20;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = count - 1;
    if (next === null) return;
    e.preventDefault();
    if (status === "playing") setStatus("paused");
    scrubToIndex(Math.max(0, Math.min(count - 1, next, main.r.length - 1)));
  };

  const onBlur = () => {
    setEngaged((g) => ({ ...g, focus: false }));
    keyboardOwnsRef.current = false;
    handles.current.forEach((h) => h?.clearScrub());
    setHover((h) => (h?.source === "keyboard" ? null : h));
  };

  const showControls = controls && !reduced && !timeline.isStatic;
  const fast = status !== "playing" || reduced; // converge tip and range at once when holding/paused

  return (
    <div ref={rootRef} className={cn("flex flex-col", className)}>
      {renderReadout ? renderReadout(readout) : <DefaultReadout readout={readout} format={formatReadout} />}
      <div
        className="relative flex flex-col"
        style={{ gap }}
        onPointerEnter={() => setEngaged((g) => (g.pointer ? g : { ...g, pointer: true }))}
        onPointerLeave={() => setEngaged((g) => (g.pointer ? { ...g, pointer: false } : g))}
        onPointerMove={(e) => {
          if (e.isTrusted && keyboardOwnsRef.current) {
            keyboardOwnsRef.current = false;
            setHover(null);
          }
        }}
      >
        {panels.map((p, pi) => (
          <LiveLine
            key={p.id}
            ref={(h) => {
              handles.current[pi] = h;
            }}
            active={mounted}
            instanceKey={instance}
            height={p.height}
            ariaLabel={p.ariaLabel}
            window={timeline.windowSecs}
            paused={effectivePaused}
            series={p.series.map((s, si) => {
              const c = counts[pi]?.[si] ?? 0;
              const pts = clockPoints[pi][si];
              return {
                id: s.id,
                label: s.label,
                color: s.color,
                data: pts.slice(0, c),
                value: c > 0 ? timeline.prepared[pi][si].values[c - 1] : 0,
              };
            })}
            referenceLine={p.referenceLine}
            formatValue={p.formatValue}
            formatTime={blankTime}
            onHover={onHover}
            lerpSpeed={fast ? 0.8 : 0.08}
            padding={paddings[pi]}
            labelReserve={reserves[pi]}
            gate={gate}
            pulse={false}
            edgeFade={false}
            emptyText={p.emptyText}
            onResize={onPlotResize}
          />
        ))}
        {/* Keyboard scrubber over the plots: focus it, then arrows step one point. Pointer events pass through. */}
        <div
          role="slider"
          tabIndex={0}
          aria-label="Date in the chart"
          aria-valuemin={0}
          aria-valuemax={Math.max(0, (counts[0]?.[0] ?? 1) - 1)}
          aria-valuenow={hover?.index ?? Math.max(0, (counts[0]?.[0] ?? 1) - 1)}
          aria-valuetext={valueText}
          onKeyDown={onKeyDown}
          onFocus={() => setEngaged((g) => ({ ...g, focus: true }))}
          onBlur={onBlur}
          className="pointer-events-none absolute inset-0"
        />
      </div>
      <ReplayAxis
        timeline={timeline}
        e={shownE}
        left={paddings.at(-1)?.left ?? BASE_PADDING.left}
        right={(paddings.at(-1)?.right ?? BASE_PADDING.right) + (reserves.at(-1) ?? 0)}
      />
      {showControls ? (
        <div className="mt-3 flex items-center gap-2">
          <Button variant="outline" onClick={togglePlay} aria-label={status === "playing" ? "Pause the replay" : "Play the replay"}>
            <SwapIcon on={status === "playing"} a={<Play weight="bold" />} b={<Pause weight="bold" />} />
            {status === "playing" ? "Pause" : "Play"}
          </Button>
          <Button variant="outline" onClick={replay}>
            <ArrowCounterClockwise weight="bold" aria-hidden />
            Replay
          </Button>
        </div>
      ) : null}
      {description ? <div className="sr-only">{description}</div> : null}
    </div>
  );
}

function DefaultReadout({ readout, format }: { readout: ReplayReadout; format: (v: number, id: string) => string }) {
  return (
    <div className="mb-2 flex min-h-6 flex-wrap items-baseline gap-x-4 gap-y-1 type-caption tabular" aria-hidden>
      <span className="text-muted-foreground">{readout.date ? formatDate(readout.date) : " "}</span>
      {readout.entries.map((e) => (
        <span key={`${e.panelId}:${e.id}`} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4" style={{ background: e.color }} />
          <span>{e.label}</span>
          <span className={cn("font-semibold", e.value !== null && e.value < 0 && "text-data-negative")}>
            {e.value === null ? "no data" : format(e.value, e.id)}
          </span>
        </span>
      ))}
    </div>
  );
}

/** Two icons in one slot: the shown one cross-fades in with a slight blur and scale (none under reduced motion). */
function SwapIcon({ on, a, b }: { on: boolean; a: ReactNode; b: ReactNode }) {
  const cls = "absolute inset-0 grid place-items-center transition-[opacity,filter,scale] duration-180 ease-out motion-reduce:transition-none";
  return (
    <span aria-hidden className="relative inline-block size-5 shrink-0">
      <span className={cn(cls, on ? "scale-75 opacity-0 blur-[3px]" : "scale-100 opacity-100 blur-0")}>{a}</span>
      <span className={cn(cls, on ? "scale-100 opacity-100 blur-0" : "scale-75 opacity-0 blur-[3px]")}>{b}</span>
    </span>
  );
}

/**
 * The time axis under the plots (visx), on Liveline's own mapping for playback position `e`. Ticks are month and
 * year starts inside the data's dates: the year on January, the short month otherwise.
 */
function ReplayAxis({
  timeline,
  e,
  left,
  right,
}: {
  timeline: { t0: number; t1: number; secPerMs: number; windowSecs: number };
  e: number;
  left: number;
  right: number;
}) {
  const { parentRef, width } = useParentSize<HTMLDivElement>({ debounceTime: 0 });
  const chartW = Math.max(0, width - left - right);
  const { t0, t1, secPerMs, windowSecs } = timeline;
  const dateAt = (r: number) => new Date(t0 + r / secPerMs);
  const scale = useMemo(
    () =>
      scaleUtc<number>({
        domain: [dateAt(e - windowSecs * (1 - RIGHT_BUFFER)), dateAt(e + windowSecs * RIGHT_BUFFER)],
        range: [left, left + chartW],
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [e, windowSecs, t0, secPerMs, left, chartW],
  );
  const ticks = scale
    .ticks(Math.max(2, Math.floor(chartW / 76)))
    .filter((d) => d.getTime() >= t0 - DAY && d.getTime() <= t1 + DAY);
  const H = 28;
  return (
    <div ref={parentRef} aria-hidden className="relative" style={{ height: H }}>
      {chartW > 0 && (
        <svg width={width} height={H} className="absolute inset-0 overflow-visible">
          <AxisBottom
            scale={scale}
            top={0}
            tickValues={ticks}
            tickFormat={(v) => formatDate(v as Date, "tick")}
            stroke="var(--border-strong)"
            tickStroke="var(--border-strong)"
            tickLength={4}
            tickLabelProps={(v) => {
              const x = scale(v as Date);
              return {
                className: "fill-subtle type-caption tabular",
                fontFamily: "inherit",
                dy: "0.4em",
                textAnchor: x - left < 18 ? "start" : left + chartW - x < 18 ? "end" : "middle",
              };
            }}
          />
        </svg>
      )}
    </div>
  );
}
