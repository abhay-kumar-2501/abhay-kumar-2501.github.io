"use client";

import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { AxisBottom } from "@visx/axis";
import { GridRows } from "@visx/grid";
import { scaleLinear } from "@visx/scale";
import { Area, Line, LinePath } from "@visx/shape";
import { bisector } from "@visx/vendor/d3-array";
import { clamp } from "es-toolkit";
import { useResizeObserver } from "usehooks-ts";

import { monthLabel } from "@/lib/sentiment-format";
import { cn } from "@/lib/utils";
import { pct, pct2 } from "./guess-content";

/**
 * the strategy guess: the actual 2024 to 2026 holdout as a drawing surface, built with visx (scales, GridRows,
 * AxisBottom, LinePath, Line, Area):
 * - Buy and hold is drawn in full; the strategy only up to the cut, a quarter of the way into the holdout.
 * - The visitor's line is BUCKET_COUNT values, one per x-bucket between the cut and the right edge; the drawn buckets are
 *   always a run from the cut. A fast stroke is filled on a straight line, so it leaves no gaps. The line itself is
 *   a visx LinePath over those points.
 * - Mouse and pen draw anywhere right of the cut. A finger draws only from the dot, so a finger anywhere else
 *   scrolls the page (touch-action: pan-y on the plot, none on the dot).
 * - Geometry is in px of the measured box. Before measuring (server render, no JS) the viewBox uses a default size
 *   with preserveAspectRatio="none" and non-scaling strokes, and every text label is HTML placed by percentages
 *   from the same visx scales, so the resting chart lines up at any width and its text is never stretched.
 */

export const BUCKET_COUNT = 48;
export type Buckets = (number | null)[];
export type HoldoutRow = readonly [year: number, buyHold: number, strategy: number];

const TICKS = [75, 50, 25, 0, -25];
const MIN = -50;
const MAX = 75;
const PAD_L = 44;
const PAD_R = 8;
const TOP = 28;
const PAD_B = 28;
const EASE = "cubic-bezier(0.25, 0.1, 0.25, 1)";
const byYear = bisector((r: HoldoutRow) => r[0]);

/** Last bucket of the drawn run from the cut (−1: nothing drawn). */
export function lastDrawn(B: Buckets): number {
  const i = B.indexOf(null);
  return i === -1 ? B.length - 1 : i - 1;
}

/** Holdout row index of the cut: a quarter of the way into the holdout. */
const cutIndex = (n: number) => Math.round((n - 1) * 0.25);

/** Return in percentage points from growth of $1. */
const val = (g: number) => (g - 1) * 100;

export function useHoldoutMath(rows: readonly HoldoutRow[]) {
  return useMemo(() => {
    const n = rows.length;
    const cut = cutIndex(n);
    const cutVal = val(rows[cut][2]);
    const rowAt = (b: number) => cut + ((n - 1 - cut) * (b + 1)) / BUCKET_COUNT;
    const realAt = (b: number) => {
      const f = rowAt(b);
      const k = Math.floor(f);
      const t = f - k;
      const a = val(rows[k][2]);
      const c = val(rows[Math.min(k + 1, n - 1)][2]);
      return a + (c - a) * t;
    };
    /** The month the visitor's line first strays more than 10 points from ours; "" if it never does. */
    const divergenceMonth = (B: Buckets): string | null => {
      const maxD = lastDrawn(B);
      if (maxD < 0) return null;
      const v = B[maxD] as number;
      for (let b = 0; b < BUCKET_COUNT; b++) {
        if (Math.abs((b <= maxD ? (B[b] as number) : v) - realAt(b)) > 10) return monthLabel(rows[Math.round(rowAt(b))][0]);
      }
      return "";
    };
    return { n, cut, cutVal, divergenceMonth, cutMonth: monthLabel(rows[cut][0]) };
  }, [rows]);
}

export type HoldoutMath = ReturnType<typeof useHoldoutMath>;

/** Buckets on a straight line from the cut to `v`. */
export function straightLine(cutVal: number, v: number): Buckets {
  return Array.from({ length: BUCKET_COUNT }, (_, j) => cutVal + ((v - cutVal) * (j + 1)) / BUCKET_COUNT);
}

/** Carry anything undrawn flat from the last point. */
export function finishLine(B: Buckets, cutVal: number): Buckets {
  const maxD = lastDrawn(B);
  const v = maxD >= 0 ? (B[maxD] as number) : cutVal;
  return B.map((x, j) => (j <= maxD ? x : v));
}

type Pt = { x: number; v: number };

export function GuessChart({
  rows,
  math,
  buckets,
  onBuckets,
  locked,
  phase,
  instant,
  ghost,
  guess = null,
  label,
}: {
  rows: readonly HoldoutRow[];
  /** From useHoldoutMath(rows), computed once by the parent. */
  math: HoldoutMath;
  buckets: Buckets;
  onBuckets: (b: Buckets) => void;
  /** After "Check my line": no more drawing. */
  locked: boolean;
  /** Reveal beat: 0 resting, 1 armed, 2 truth drawing, 3 gap shaded, 4 end label shown. */
  phase: number;
  /** Show the reveal's end state without transitions (reduced motion, or a restored call). */
  instant: boolean;
  /** The previous run's call ("Your last guess"), if any. */
  ghost: number | null;
  /** The visitor's checked call (end of their line), labelled at the right edge once revealed. */
  guess?: number | null;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ W: 640, H: 300 });
  const { W, H } = size;
  const { n, cut, cutVal } = math;
  const gridFadeId = useId();

  // Geometry follows the box (a hidden, zero-size box keeps the last size).
  useResizeObserver({
    ref: ref as RefObject<HTMLDivElement>, // usehooks-ts types predate React 19's nullable refs
    box: "border-box",
    onResize: ({ width = 0, height = 0 }) => {
      if (width > 0 && height > 0) setSize({ W: Math.round(width), H: Math.round(height) });
    },
  });

  const x0 = PAD_L;
  const x1 = W - PAD_R;
  const bot = H - PAD_B;
  const xScale = useMemo(() => scaleLinear<number>({ domain: [0, n - 1], range: [x0, x1] }), [n, x0, x1]);
  const yScale = useMemo(() => scaleLinear<number>({ domain: [MIN, MAX], range: [bot, TOP] }), [bot]);
  const y = (v: number) => yScale(v);
  const vAt = (py: number) => yScale.invert(py);
  const cutX = xScale(cut);
  const bx = (b: number) => cutX + ((x1 - cutX) * (b + 1)) / BUCKET_COUNT;

  const series = useMemo(
    () => ({
      before: rows.slice(0, cut + 1).map((r, k) => ({ k, r })),
      after: rows.slice(cut).map((r, k) => ({ k: k + cut, r })),
      all: rows.map((r, k) => ({ k, r })),
    }),
    [rows, cut],
  );

  const maxD = lastDrawn(buckets);
  const pen: Pt[] =
    maxD >= 0
      ? [{ x: cutX, v: cutVal }, ...buckets.slice(0, maxD + 1).map((v, b) => ({ x: bx(b), v: v as number }))]
      : [];

  /** The visitor's value at holdout row k, read off their line (linear between the bucket points). */
  const userAt = (k: number) => {
    const p = ((xScale(k) - cutX) / (x1 - cutX)) * BUCKET_COUNT - 1;
    if (p <= -1) return cutVal;
    const j = Math.floor(p);
    const a = j < 0 ? cutVal : (buckets[Math.min(j, BUCKET_COUNT - 1)] as number);
    const c = buckets[Math.min(j + 1, BUCKET_COUNT - 1)] as number;
    return a + (c - a) * (p - j);
  };
  const showGap = locked && maxD === BUCKET_COUNT - 1;

  /* ---- drawing ---- */
  const live = useRef(buckets);
  useEffect(() => {
    live.current = buckets;
  }, [buckets]);
  const drag = useRef<{ on: boolean; prev: { b: number; v: number } | null; pend: [number, number] | null; raf: number }>(
    { on: false, prev: null, pend: null, raf: 0 },
  );
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const take = (cx: number, cy: number) => {
    const el = ref.current;
    if (!el) return;
    const rc = el.getBoundingClientRect();
    const px = clamp(((cx - rc.left) * W) / rc.width, cutX, x1);
    const v = clamp(vAt(((cy - rc.top) * H) / rc.height), MIN, MAX);
    const b = clamp(Math.round(((px - cutX) / (x1 - cutX)) * BUCKET_COUNT) - 1, 0, BUCKET_COUNT - 1);
    const B = live.current.slice();
    const md = lastDrawn(B);
    // Fill buckets a..b (either direction) on a straight line from va to vb.
    const fill = (a: number, va: number, bb: number, vb: number) => {
      const s = Math.sign(bb - a) || 1;
      for (let j = a + s; s > 0 ? j <= bb : j >= bb; j += s) B[j] = va + ((vb - va) * (j - a)) / (bb - a || 1);
      if (a === bb) B[bb] = vb;
    };
    const st = drag.current;
    if (!st.prev) {
      const a = Math.min(b - 1, md); // continue from the drawn run (or the cut)
      fill(a, a >= 0 ? (B[a] as number) : cutVal, b, v);
    } else fill(st.prev.b, st.prev.v, b, v);
    st.prev = { b, v };
    live.current = B;
    setPos({ x: px, y: y(v) }); // the pen dot rides under the finger
    onBuckets(B);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (locked || e.button > 0) return;
    const el = ref.current;
    if (!el) return;
    const onHandle = (e.target as HTMLElement).dataset.handle === "true";
    if (e.pointerType === "touch") {
      if (!onHandle) return; // a finger elsewhere scrolls the page
    } else {
      const rc = el.getBoundingClientRect();
      if (!onHandle && ((e.clientX - rc.left) * W) / rc.width < cutX - 6) return;
    }
    drag.current.on = true;
    drag.current.prev = null;
    setDragging(true);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    take(e.clientX, e.clientY);
    e.preventDefault();
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = drag.current;
    if (!st.on) return;
    st.pend = [e.clientX, e.clientY];
    if (!st.raf)
      st.raf = requestAnimationFrame(() => {
        st.raf = 0;
        const p = st.pend;
        st.pend = null;
        if (p && st.on) take(p[0], p[1]);
      });
  };
  const end = () => {
    const st = drag.current;
    if (!st.on) return;
    cancelAnimationFrame(st.raf);
    st.raf = 0;
    if (st.pend) take(st.pend[0], st.pend[1]);
    st.pend = null;
    st.on = false;
    st.prev = null;
    setDragging(false);
    setPos(null);
  };
  useEffect(() => () => cancelAnimationFrame(drag.current.raf), []);

  /* ---- positions (percent of the box, so server-rendered labels line up before measuring) ---- */
  const px = (x: number) => `${((x / W) * 100).toFixed(3)}%`;
  const py = (yy: number) => `${((yy / H) * 100).toFixed(3)}%`;
  const handle = pos ?? (maxD >= 0 ? { x: bx(maxD), y: y(buckets[maxD] as number) } : { x: cutX, y: y(cutVal) });
  const endBh = { x: x1, y: y(val(rows[n - 1][1])) };
  const endSt = { x: x1, y: y(val(rows[n - 1][2])) };
  // End labels run leftward from their dot, above it by default. Each one takes the first of four slots (above,
  // below, then further out) where no line passes under its text: its own line, the other series, the visitor's
  // line, and the label already placed. Rows are read by x from the same scales; the text width is estimated.
  const rowY = (col: 1 | 2, x: number) => {
    const f = clamp(xScale.invert(x), 0, n - 1);
    const k = Math.floor(f);
    const a = rows[k][col];
    const c = rows[Math.min(k + 1, n - 1)][col];
    return y(val(a + (c - a) * (f - k)));
  };
  const lineYs = (x: number): number[] => {
    // The strategy counts before it is drawn in too, so a label never jumps when the answer appears.
    const out = [rowY(1, x), rowY(2, x)];
    if (maxD >= 0 && x >= cutX) {
      const k = xScale.invert(x);
      if (x <= bx(maxD)) out.push(y(userAt(k)));
    }
    return out;
  };
  const LABEL_H = 18;
  const SLOTS = [-6 - LABEL_H, 10, -10 - 2 * LABEL_H, 14 + LABEL_H];
  const placeLabel = (at: { x: number; y: number }, chars: number, taken: [number, number][]): number => {
    const w = chars * 7.5 + 8;
    let best = SLOTS[0];
    let bestHits = Infinity;
    for (const off of SLOTS) {
      const t = at.y + off;
      const b = t + LABEL_H;
      if (t < 0 || b > bot + 4) continue;
      let hits = taken.some(([t0, b0]) => b > t0 && t < b0) ? 1000 : 0;
      for (let x = Math.max(x0, at.x - w); x <= at.x - 4; x += 3) {
        if (lineYs(x).some((ly) => ly > t - 2 && ly < b + 2)) hits++;
      }
      if (hits < bestHits) {
        best = off;
        bestHits = hits;
      }
      if (hits === 0) break;
    }
    return best;
  };
  const bhFigure = pct2(val(rows[n - 1][1]));
  const stFigure = pct2(val(rows[n - 1][2]));
  const bhOff = placeLabel(endBh, `Buy and hold ${bhFigure}`.length, []);
  const stOff = placeLabel(endSt, `Strategy ${stFigure}`.length, [[endBh.y + bhOff, endBh.y + bhOff + LABEL_H]]);
  // The visitor's end label (after the reveal): placed last, clear of the other two.
  const endYou = guess != null ? { x: x1, y: y(guess) } : null;
  const youFigure = guess != null ? pct(guess) : "";
  const youOff = endYou
    ? placeLabel(endYou, `Your line ${youFigure}`.length, [
        [endBh.y + bhOff, endBh.y + bhOff + LABEL_H],
        [endSt.y + stOff, endSt.y + stOff + LABEL_H],
      ])
    : 0;

  // "Last time": beside its dot (to the left), under it or above it, whichever crosses no end label and the fewest
  // lines. Boxes are [top, bottom, right edge] in px of the plot.
  const ghostPlace = ((): "beside" | "below" | "above" => {
    if (ghost == null) return "beside";
    const gy = y(ghost);
    const w = 9 * 7.5;
    const taken: [number, number][] = [
      [endBh.y + bhOff - 2, endBh.y + bhOff + LABEL_H + 2],
      [endSt.y + stOff - 2, endSt.y + stOff + LABEL_H + 2],
      ...(endYou ? [[endYou.y + youOff - 2, endYou.y + youOff + LABEL_H + 2] as [number, number]] : []),
    ];
    const options: ["beside" | "below" | "above", number, number, number][] = [
      ["beside", gy - 9, gy + 9, x1 - 16],
      ["below", gy + 10, gy + 28, x1 + 5],
      ["above", gy - 28, gy - 10, x1 + 5],
    ];
    let best: "beside" | "below" | "above" = "below";
    let bestHits = Infinity;
    for (const [place, t, b, right] of options) {
      if (t < 0 || b > bot + 4) continue;
      let hits = taken.some(([t0, b0]) => b > t0 && t < b0) ? 1000 : 0;
      for (let x = right - w; x <= right; x += 3) if (lineYs(x).some((ly) => ly > t - 2 && ly < b + 2)) hits++;
      if (hits < bestHits) {
        best = place;
        bestHits = hits;
      }
    }
    return best;
  })();

  const xTicks = useMemo(() => {
    const out: { k: number; label: string; minor: boolean }[] = [];
    const first = Math.ceil(rows[0][0] * 2) / 2;
    for (let t = first; t <= rows[n - 1][0]; t += 0.5) {
      // The first row on or after t.
      const k = Math.min(n - 1, byYear.left(rows, t));
      const minor = t % 1 !== 0;
      out.push({ k, label: minor ? "Jul" : String(t), minor });
    }
    return out;
  }, [rows, n]);

  const truthOn = phase >= 2;
  const anim = !instant;
  const xOf = (d: { k: number }) => xScale(d.k);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      className={cn(
        "relative h-[17rem] w-full touch-pan-y select-none sm:h-80",
        !locked && "cursor-default",
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <svg
        className="absolute inset-0 size-full overflow-visible [&_*]:[vector-effect:non-scaling-stroke]"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        fill="none"
      >
        {/* Gridlines fade out at their open right end instead of stopping hard. */}
        <defs>
          <linearGradient id={gridFadeId} gradientUnits="userSpaceOnUse" x1={x0} x2={x1} y1={0} y2={0}>
            <stop offset="0.85" stopColor="var(--grid)" />
            <stop offset="1" stopColor="var(--grid)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <GridRows
          scale={yScale}
          tickValues={TICKS}
          left={x0}
          width={x1 - x0}
          stroke={`url(#${gridFadeId})`}
          strokeWidth={1}
          shapeRendering="crispEdges"
        />
        <AxisBottom
          scale={xScale}
          top={bot}
          tickValues={xTicks.map((t) => t.k)}
          tickLength={4}
          stroke="var(--border-strong)"
          tickStroke="var(--border-strong)"
          tickComponent={() => null}
          axisLineClassName="[shape-rendering:crispEdges]"
          tickClassName="[shape-rendering:crispEdges]"
        />

        {/* the holdout split */}
        <Line
          from={{ x: cutX, y: 4 }}
          to={{ x: cutX, y: bot }}
          stroke="var(--annotation)"
          strokeWidth={1}
          strokeDasharray="4 4"
          shapeRendering="crispEdges"
        />

        {/* area between the visitor's line and the truth */}
        {showGap && (
          <Area
            data={series.after}
            x={xOf}
            y0={(d) => y(userAt(d.k))}
            y1={(d) => y(val(d.r[2]))}
            fill="var(--series-3)"
            fillOpacity={0.12}
            stroke="none"
            style={{ opacity: phase >= 3 ? 1 : 0, transition: anim ? "opacity 300ms ease-out" : "none" }}
          />
        )}

        <LinePath data={series.all} x={xOf} y={(d) => y(val(d.r[1]))} stroke="var(--series-1)" strokeWidth={1.5} strokeLinejoin="round" />
        <LinePath data={series.before} x={xOf} y={(d) => y(val(d.r[2]))} stroke="var(--series-2)" strokeWidth={2} strokeLinejoin="round" />
        {phase >= 1 && (
          <LinePath
            data={series.after}
            x={xOf}
            y={(d) => y(val(d.r[2]))}
            stroke="var(--series-2)"
            strokeWidth={2}
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray="1 1"
            style={{
              // pathLength-based dashes need the path's own coordinate space (no non-scaling stroke).
              vectorEffect: "none",
              strokeDashoffset: truthOn ? 0 : 1,
              transition: anim && truthOn ? `stroke-dashoffset 1200ms ${EASE}` : "none",
            }}
          />
        )}

        {/* hint: a dashed ochre stub from the cut until something is drawn */}
        {!locked && maxD < 0 && (
          <Line
            from={{ x: cutX + 12, y: y(cutVal) }}
            to={{ x: cutX + 40, y: y(cutVal) }}
            stroke="var(--series-3)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
        )}
        {pen.length > 0 && (
          <LinePath
            data={pen}
            x={(p) => p.x}
            y={(p) => y(p.v)}
            stroke="var(--series-3)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>

      {/* axis labels, placed from the same scales */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 type-caption text-subtle tabular">
        {[...TICKS, MIN].map((t) => (
          <span
            key={t}
            className="absolute right-[calc(100%-2.25rem)] -translate-y-1/2 leading-none whitespace-nowrap"
            style={{ top: py(y(t)) }}
          >
            {pct(t)}
          </span>
        ))}
        {xTicks.map((t, i) => (
          <span
            key={t.k}
            className={cn(
              "absolute leading-none whitespace-nowrap",
              i === xTicks.length - 1 && xScale(t.k) > W - 24 ? "-translate-x-full" : "-translate-x-1/2",
              t.minor && "max-sm:hidden",
            )}
            style={{ left: px(xScale(t.k)), top: py(bot + 10) }}
          >
            {t.label}
          </span>
        ))}
        {/* Right-aligned to the cut, but never past the chart's left edge (`safe`: on a phone it starts at the edge). */}
        <span className="absolute left-0 flex justify-end-safe pr-2" style={{ width: px(cutX), top: 6 }}>
          <span className={cn("leading-none whitespace-nowrap text-muted-foreground", HALO)}>Seen by the model</span>
        </span>
        <span
          className={cn("absolute pl-2 leading-none whitespace-nowrap text-muted-foreground", HALO)}
          style={{ left: px(cutX), top: 6 }}
        >
          Your guess
        </span>
      </div>

      {/* end labels: buy and hold from the start, the strategy once its line has drawn in */}
      <EndLabel at={endBh} px={px} py={py} offset={bhOff} name="Buy and hold" figure={bhFigure} color="var(--series-1)" />
      <EndLabel
        offset={stOff}
        at={endSt}
        px={px}
        py={py}
        name="Our strategy"
        figure={stFigure}
        color="var(--series-2)"
        negative={val(rows[n - 1][2]) < 0}
        style={{ opacity: phase >= 4 ? 1 : 0, transition: anim ? "opacity 200ms ease-out" : "none" }}
      />

      {endYou && (
        <EndLabel
          at={endYou}
          px={px}
          py={py}
          offset={youOff}
          name="Your line"
          figure={youFigure}
          color="var(--series-3)"
          negative={guess != null && guess < 0}
          style={{ opacity: phase >= 4 ? 1 : 0, transition: anim ? "opacity 200ms ease-out" : "none" }}
        />
      )}

      {ghost != null && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-2.5 -translate-1/2 rounded-full border-[1.5px] border-dashed border-series-3"
          style={{ left: px(x1), top: py(y(ghost)) }}
        >
          <span
            className={cn(
              "absolute type-caption leading-none whitespace-nowrap text-series-3",
              HALO,
              ghostPlace === "beside" && "top-1/2 right-4 -translate-y-1/2",
              ghostPlace === "below" && "top-[calc(100%+6px)] right-0",
              ghostPlace === "above" && "right-0 bottom-[calc(100%+6px)]",
            )}
          >
            Your last guess
          </span>
        </span>
      )}

      {/* the drawable zone and the pen dot */}
      {!locked && (
        <div aria-hidden="true" className="absolute inset-y-0 right-0 cursor-crosshair" style={{ left: px(cutX) }} />
      )}
      {/* Locked with nothing drawn (a skip): no pen dot, since nothing can be drawn and no "Your line" is shown. */}
      {(!locked || maxD >= 0) && (
        <span
          aria-hidden="true"
          data-handle="true"
          className={cn(
            "absolute flex size-11 -translate-1/2 touch-none items-center justify-center rounded-full",
            locked ? "pointer-events-none" : "cursor-crosshair",
          )}
          style={{ left: px(handle.x), top: py(handle.y) }}
        >
          <span
            data-handle="true"
            className={cn(
              "rounded-full bg-series-3 ring-2 ring-background",
              locked ? "size-2" : dragging ? "size-4" : "size-3.5",
            )}
          />
        </span>
      )}
    </div>
  );
}

/** A 3px halo in the page colour behind chart text, so a line running under a label never strikes through it. */
const HALO = "[-webkit-text-stroke:6px_var(--background)] [paint-order:stroke_fill]";

function EndLabel({
  at,
  px,
  py,
  offset,
  name,
  figure,
  color,
  negative = false,
  style,
}: {
  at: { x: number; y: number };
  px: (x: number) => string;
  py: (y: number) => string;
  /** Top of the label text, in px from the end point (negative: above it). */
  offset: number;
  name: string;
  figure: string;
  color: string;
  negative?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute" style={{ left: px(at.x), top: py(at.y), ...style }}>
      <span className="absolute size-[7px] -translate-1/2 rounded-full" style={{ background: color }} />
      <span
        className={cn("absolute right-2 type-caption leading-[18px] whitespace-nowrap text-muted-foreground", HALO)}
        style={{ top: offset }}
      >
        {name}{" "}
        <span className={cn("font-semibold tabular", negative ? "text-data-negative" : "text-foreground")}>{figure}</span>
      </span>
    </span>
  );
}
