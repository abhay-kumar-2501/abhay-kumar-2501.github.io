"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { MINUS, pct } from "./call-content";

/**
 * Round 1 of "Make the call": the real 2024–26 holdout, drawn by hand in SVG (a drawing surface, not a Liveline
 * chart). Ported from makeChart() in assets/js/call.js:
 * - Buy and hold is drawn in full; the strategy only up to the cut, a quarter of the way into the holdout.
 * - The visitor's line is NB values, one per x-bucket between the cut and the right edge; the drawn buckets are
 *   always a run from the cut. A fast stroke is filled on a straight line, so it leaves no gaps.
 * - Mouse and pen draw anywhere right of the cut. A finger draws only from the dot, so a finger anywhere else
 *   scrolls the page (touch-action: pan-y on the plot, none on the dot).
 * - Geometry is in px of the measured box. Before measuring (server render, no JS) the viewBox uses a default
 *   size with preserveAspectRatio="none", and every text label is HTML placed by percentages, so the resting
 *   chart still lines up at any width.
 */

export const NB = 48;
export type Buckets = (number | null)[];
export type HoldoutRow = readonly [year: number, buyHold: number, strategy: number];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TICKS = [75, 50, 25, 0, -25, -50];
const MIN = -50;
const MAX = 75;
const PAD_L = 44;
const PAD_R = 8;
const TOP = 28;
const PAD_B = 28;
const EASE = "cubic-bezier(0.25, 0.1, 0.25, 1)";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const f1 = (n: number) => n.toFixed(1);

/** Last bucket of the drawn run from the cut (−1: nothing drawn). */
export function lastDrawn(B: Buckets): number {
  const i = B.indexOf(null);
  return i === -1 ? B.length - 1 : i - 1;
}

/** Holdout row index of the cut (call.js CUT). */
export const cutIndex = (n: number) => Math.round((n - 1) * 0.25);

/** Return in percentage points from growth of $1. */
const val = (g: number) => (g - 1) * 100;

export function useHoldoutMath(rows: readonly HoldoutRow[]) {
  return useMemo(() => {
    const n = rows.length;
    const cut = cutIndex(n);
    const cutVal = val(rows[cut][2]);
    const rowAt = (b: number) => cut + ((n - 1 - cut) * (b + 1)) / NB;
    const realAt = (b: number) => {
      const f = rowAt(b);
      const k = Math.floor(f);
      const t = f - k;
      const a = val(rows[k][2]);
      const c = val(rows[Math.min(k + 1, n - 1)][2]);
      return a + (c - a) * t;
    };
    const monthOf = (year: number) => {
      const Y = Math.floor(year);
      return MONTHS[Math.min(11, Math.floor((year - Y) * 12))] + " " + Y;
    };
    /** The month the visitor's line first strays more than 10 points from ours; "" if it never does (api.parts). */
    const parts = (B: Buckets): string | null => {
      const maxD = lastDrawn(B);
      if (maxD < 0) return null;
      const v = B[maxD] as number;
      for (let b = 0; b < NB; b++) {
        if (Math.abs((b <= maxD ? (B[b] as number) : v) - realAt(b)) > 10) return monthOf(rows[Math.round(rowAt(b))][0]);
      }
      return "";
    };
    return { n, cut, cutVal, parts, cutMonth: monthOf(rows[cut][0]) };
  }, [rows]);
}

/** Buckets on a straight line from the cut to `v` (api.line). */
export function straightLine(cutVal: number, v: number): Buckets {
  return Array.from({ length: NB }, (_, j) => cutVal + ((v - cutVal) * (j + 1)) / NB);
}

/** Carry anything undrawn flat from the last point (api.finish). */
export function finishLine(B: Buckets, cutVal: number): Buckets {
  const maxD = lastDrawn(B);
  const v = maxD >= 0 ? (B[maxD] as number) : cutVal;
  return B.map((x, j) => (j <= maxD ? x : v));
}

export function CallChart({
  rows,
  buckets,
  onBuckets,
  locked,
  phase,
  instant,
  ghost,
  kbFocus,
  label,
  bhLabel,
  stLabel,
}: {
  rows: readonly HoldoutRow[];
  buckets: Buckets;
  onBuckets: (b: Buckets) => void;
  /** After "Check my line": no more drawing. */
  locked: boolean;
  /** Reveal beat: 0 resting, 1 armed, 2 truth drawing, 3 gap shaded, 4 end label shown. */
  phase: number;
  /** Show the reveal's end state without transitions (reduced motion, or a restored round). */
  instant: boolean;
  /** The previous run's call ("last time"), if any. */
  ghost: number | null;
  /** The end-point slider has keyboard focus: ring the dot so the two read as one control. */
  kbFocus: boolean;
  label: string;
  bhLabel: string;
  stLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ W: 640, H: 300 });
  const { W, H } = size;
  const { n, cut, cutVal } = useHoldoutMath(rows);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize({ W: Math.round(r.width), H: Math.round(r.height) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const x0 = PAD_L;
  const x1 = W - PAD_R;
  const top = TOP;
  const bot = H - PAD_B;
  const y = useCallback((v: number) => top + ((MAX - v) / (MAX - MIN)) * (bot - top), [top, bot]);
  const vAt = (py: number) => MAX - ((py - top) / (bot - top)) * (MAX - MIN);
  const xr = useCallback((k: number) => x0 + ((x1 - x0) * k) / (n - 1), [x0, x1, n]);
  const cutX = xr(cut);
  const bx = (b: number) => cutX + ((x1 - cutX) * (b + 1)) / NB;

  const paths = useMemo(() => {
    const line = (col: 1 | 2, from: number, to: number) => {
      let d = "";
      for (let k = from; k <= to; k++) d += (k === from ? "M" : "L") + f1(xr(k)) + " " + f1(y(val(rows[k][col])));
      return d;
    };
    return { bh: line(1, 0, n - 1), stBefore: line(2, 0, cut), stAfter: line(2, cut, n - 1) };
  }, [rows, n, cut, xr, y]);

  const maxD = lastDrawn(buckets);
  let pen = "";
  if (maxD >= 0) {
    pen = `M${f1(cutX)} ${f1(y(cutVal))}`;
    for (let b = 0; b <= maxD; b++) pen += ` L${f1(bx(b))} ${f1(y(buckets[b] as number))}`;
  }
  let gap = "";
  if (locked && maxD === NB - 1) {
    gap = pen;
    for (let k = n - 1; k >= cut; k--) gap += ` L${f1(xr(k))} ${f1(y(val(rows[k][2])))}`;
    gap += " Z";
  }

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
    const b = clamp(Math.round(((px - cutX) / (x1 - cutX)) * NB) - 1, 0, NB - 1);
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
  // The strategy's label sits above its end unless the visitor's line ends just above it: then below, so the two
  // don't overlap.
  const userEnd = buckets[NB - 1];
  const clearAbove = (endY: number) => userEnd == null || y(userEnd) > endY || endY - y(userEnd) > 22;
  const stAbove = clearAbove(endSt.y);
  const bhAbove = clearAbove(endBh.y);

  const xTicks = useMemo(() => {
    const out: { x: number; label: string; minor: boolean }[] = [];
    const first = Math.ceil(rows[0][0] * 2) / 2;
    for (let t = first; t <= rows[n - 1][0]; t += 0.5) {
      let k = 0;
      while (k < n - 1 && rows[k][0] < t) k++;
      const minor = t % 1 !== 0;
      out.push({ x: xr(k), label: minor ? "Jul" : String(t), minor });
    }
    return out;
  }, [rows, n, xr]);

  const truthOn = phase >= 2;
  const anim = !instant;

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      className={cn(
        "relative h-[17rem] w-full touch-pan-y select-none sm:h-80 lg:h-[clamp(14rem,calc(100svh-26rem),20rem)]",
        !locked && "cursor-default",
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <svg
        className="absolute inset-0 size-full overflow-visible"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        fill="none"
      >
        {/* gridlines (horizontal only) and the x axis */}
        {TICKS.map((t) => (
          <line
            key={t}
            x1={x0}
            x2={x1}
            y1={f1(y(t))}
            y2={f1(y(t))}
            stroke={t === MIN ? "var(--border-strong)" : "var(--grid)"}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            shapeRendering="crispEdges"
          />
        ))}
        {xTicks.map((t) => (
          <line
            key={t.x}
            x1={f1(t.x)}
            x2={f1(t.x)}
            y1={f1(bot)}
            y2={f1(bot + 4)}
            stroke="var(--border-strong)"
            vectorEffect="non-scaling-stroke"
            shapeRendering="crispEdges"
          />
        ))}

        {/* the holdout split */}
        <line
          x1={f1(cutX)}
          x2={f1(cutX)}
          y1={4}
          y2={f1(bot)}
          stroke="var(--annotation)"
          strokeWidth={1}
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
          shapeRendering="crispEdges"
        />

        {/* area between the visitor's line and the truth */}
        {gap && (
          <path
            d={gap}
            fill="var(--series-3)"
            fillOpacity={0.12}
            stroke="none"
            style={{ opacity: phase >= 3 ? 1 : 0, transition: anim ? "opacity 300ms ease-out" : "none" }}
          />
        )}

        <path
          d={paths.bh}
          stroke="var(--series-1)"
          strokeWidth={1.5}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={paths.stBefore}
          stroke="var(--series-2)"
          strokeWidth={2}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {phase >= 1 && (
          <path
            d={paths.stAfter}
            stroke="var(--series-2)"
            strokeWidth={2}
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray="1 1"
            style={{
              strokeDashoffset: truthOn ? 0 : 1,
              transition: anim && truthOn ? `stroke-dashoffset 1200ms ${EASE}` : "none",
            }}
          />
        )}

        {/* hint: a dashed ochre stub from the cut until something is drawn */}
        {!locked && maxD < 0 && (
          <line
            x1={f1(cutX + 12)}
            x2={f1(cutX + 40)}
            y1={f1(y(cutVal))}
            y2={f1(y(cutVal))}
            stroke="var(--series-3)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {pen && (
          <path
            d={pen}
            stroke="var(--series-3)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>

      {/* axis labels */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 type-caption text-subtle tabular">
        {TICKS.map((t) => (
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
            key={t.x}
            className={cn(
              "absolute leading-none whitespace-nowrap",
              i === xTicks.length - 1 && t.x > W - 24 ? "-translate-x-full" : "-translate-x-1/2",
              t.minor && "max-sm:hidden",
            )}
            style={{ left: px(t.x), top: py(bot + 10) }}
          >
            {t.label}
          </span>
        ))}
        <span
          className="absolute -translate-x-full pr-2 leading-none whitespace-nowrap text-muted-foreground"
          style={{ left: px(cutX), top: 6 }}
        >
          Judged on
        </span>
        <span
          className="absolute pl-2 leading-none whitespace-nowrap text-muted-foreground"
          style={{ left: px(cutX), top: 6 }}
        >
          Came next
        </span>
      </div>

      {/* end labels: buy and hold from the start, the strategy once its line has drawn in */}
      <EndLabel at={endBh} px={px} py={py} above={bhAbove} name={bhLabel} figure={pct2(val(rows[n - 1][1]))} color="var(--series-1)" />
      <EndLabel
        above={stAbove}
        at={endSt}
        px={px}
        py={py}
        name={stLabel}
        figure={pct2(val(rows[n - 1][2]))}
        color="var(--series-2)"
        negative={val(rows[n - 1][2]) < 0}
        style={{ opacity: phase >= 4 ? 1 : 0, transition: anim ? "opacity 200ms ease-out" : "none" }}
      />

      {ghost != null && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute size-2.5 -translate-1/2 rounded-full border-[1.5px] border-dashed border-series-3"
          style={{ left: px(x1), top: py(y(ghost)) }}
        >
          <span className="absolute top-1/2 right-4 -translate-y-1/2 type-caption whitespace-nowrap text-series-3">
            Last time
          </span>
        </span>
      )}

      {/* the drawable zone and the pen dot */}
      {!locked && (
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 cursor-crosshair"
          style={{ left: px(cutX) }}
        />
      )}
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
            kbFocus && !locked && "outline-2 outline-offset-4 outline-ring outline-solid",
          )}
        />
      </span>
    </div>
  );
}

const pct2 = (v: number) => (v > 0 ? "+" : v < 0 ? MINUS : "") + Math.abs(v).toFixed(2) + "%";

function EndLabel({
  at,
  px,
  py,
  above = false,
  name,
  figure,
  color,
  negative = false,
  style,
}: {
  at: { x: number; y: number };
  px: (x: number) => string;
  py: (y: number) => string;
  above?: boolean;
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
        className={cn(
          "absolute right-2 type-caption whitespace-nowrap text-muted-foreground",
          above ? "bottom-1.5" : "top-3",
        )}
      >
        {name}{" "}
        <span className={cn("font-semibold tabular", negative ? "text-data-negative" : "text-foreground")}>{figure}</span>
      </span>
    </span>
  );
}
