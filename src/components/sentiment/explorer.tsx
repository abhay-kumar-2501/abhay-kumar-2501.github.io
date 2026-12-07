"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { fnRefId } from "@/components/content/footnote-ids";
import { FootnoteRef } from "@/components/content/footnote-ref";
import { note } from "@/components/sentiment/notes";
import { Button } from "@/components/ui/button";
import { SliderField } from "@/components/ui/slider";
import { SegmentedControl } from "@/components/ui/toggle-group";
import { ToggleChip } from "@/components/ui/toggle";
import { accuracyRows, decimalYearToDate, formatDate, holdoutRows, validationRows } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/**
 * Fig. 2, "Check it yourself": the validation and holdout curves on one timeline, for reading closely.
 * Ported from the old sentiment-explore.js and kept custom (Liveline cannot zoom, brush or hold a split line).
 *
 *  - Read any point: hover, slide a finger, or focus the plot and use the arrow keys.
 *  - Zoom: drag across the plot; double-click or "Reset zoom" to go back.
 *  - The dividing line between "judged on" and "came next": drag it, or focus it and use the arrow keys.
 *  - What-if on the stored curves (note 5): share in the strategy, a cost per position change, and the assumed
 *    share of days the position changes. Nothing is re-fitted. Same formula as the old page.
 * Cut from the old version as decoration: the zoom strip, the "best gap you've found" score and the spring motion.
 */

type SeriesId = "bh" | "st" | "wi";
type Scale = "rep" | "edge";

const SERIES: Record<SeriesId, { label: string; color: string; dash?: string }> = {
  bh: { label: "Buy & hold", color: "var(--series-1)" },
  st: { label: "Strategy", color: "var(--series-2)" },
  wi: { label: "What-if", color: "var(--series-3)", dash: "6 4" },
};

/* ------------------------------------------------------------------ data */

type Win = { x: number[]; bh: number[]; st: number[] };

// Each window starts at $1 on its first day, as on the old page (validation 15 Mar 2019, holdout 2 Jan 2024).
const win = (rows: typeof validationRows, start: number): Win => {
  const r = [{ year: start, buyHold: 1, strategy: 1 }, ...rows.filter((q) => q.year > start + 1e-6)];
  return { x: r.map((q) => q.year), bh: r.map((q) => q.buyHold), st: r.map((q) => q.strategy) };
};
const V = win(validationRows, 2019.2);
const HO = win(holdoutRows, 2024 + 1 / 366);
const X = [...V.x, ...HO.x];
const NV = V.x.length;
const LO = X[0];
const HI = X[X.length - 1];
const SPLIT = HO.x[0];
const AX = accuracyRows.map((r) => r.year);
const AV = accuracyRows.map((r) => r.accuracy);

/** What-if on one window's stored curve (old page, note 5). */
function whatIf(w: Win, share: number, bps: number, flip: number): number[] {
  const out = [1];
  const d = (bps / 1e4) * flip * share;
  for (let k = 1; k < w.x.length; k++) {
    const rs = w.st[k] / w.st[k - 1] - 1;
    const rb = w.bh[k] / w.bh[k - 1] - 1;
    const days = Math.max(0, (w.x[k] - w.x[k - 1]) * 252);
    out.push(out[k - 1] * (1 + share * rs + (1 - share) * rb) * Math.pow(1 - d, days));
  }
  return out;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function interp(xs: readonly number[], vs: readonly number[], at: number): number | null {
  if (at < xs[0] - 1e-6 || at > xs[xs.length - 1] + 1e-6) return null;
  for (let k = 1; k < xs.length; k++) if (xs[k] >= at) return lerp(vs[k - 1], vs[k], (at - xs[k - 1]) / (xs[k] - xs[k - 1] || 1));
  return vs[vs.length - 1];
}

const MINUS = "−";
const pct = (v: number, d = 1) => `${v < 0 ? MINUS : v > 0 ? "+" : ""}${Math.abs(v * 100).toFixed(d)}%`;
const pts = (v: number) => `${v < 0 ? MINUS : v > 0 ? "+" : ""}${Math.abs(v * 100).toFixed(1)} points`;
const when = (yr: number) => formatDate(decimalYearToDate(yr), "month");

/* ---------------------------------------------------------------- layout */

const MAIN_H = 300;
const ACC_H = 84;
const GAP = 16;
const M = { l: 52, r: 12, t: 12 };

function nearest(xs: readonly number[], v: number) {
  let best = 0;
  for (let k = 1; k < xs.length; k++) if (Math.abs(xs[k] - v) < Math.abs(xs[best] - v)) best = k;
  return best;
}

function niceTicks(lo: number, hi: number, count = 4) {
  const span = hi - lo || 1;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(+t.toFixed(10));
  return out;
}

export function Explorer() {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState<Record<SeriesId | "acc", boolean>>({ bh: true, st: true, wi: false, acc: true });
  const [scale, setScale] = useState<Scale>("rep");
  const [zoom, setZoom] = useState<[number, number]>([LO, HI]);
  const [div, setDiv] = useState(SPLIT);
  const [share, setShare] = useState(100);
  const [bps, setBps] = useState(0);
  const [flip, setFlip] = useState(50);
  const [hover, setHover] = useState<number | null>(null);
  const [brush, setBrush] = useState<[number, number] | null>(null);
  const [width, setWidth] = useState(0);

  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ kind: "brush" | "split"; x0: number; id: number } | null>(null);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  /* data for the current what-if */
  const data = useMemo(() => {
    const s = share / 100;
    const f = flip / 100;
    const wv = whatIf(V, s, bps, f);
    const wh = whatIf(HO, s, bps, f);
    const rep: Record<SeriesId, number[]> = { bh: [...V.bh, ...HO.bh], st: [...V.st, ...HO.st], wi: [...wv, ...wh] };
    const chain = {} as Record<SeriesId, number[]>;
    (Object.keys(rep) as SeriesId[]).forEach((k) => {
      const v = k === "wi" ? wv : V[k];
      const h = k === "wi" ? wh : HO[k];
      const last = v[v.length - 1];
      chain[k] = [...v, ...h.map((q) => q * last)];
    });
    return { rep, chain, wv, wh };
  }, [share, bps, flip]);

  /* geometry */
  const plotW = Math.max(0, width - M.l - M.r);
  const showAcc = on.acc;
  const totalH = M.t + MAIN_H + (showAcc ? GAP + ACC_H : 0) + 24;
  const [z0, z1] = zoom;
  const xs = useCallback((yr: number) => M.l + ((yr - z0) / (z1 - z0 || 1)) * plotW, [z0, z1, plotW]);
  const yrAt = useCallback((px: number) => z0 + ((px - M.l) / (plotW || 1)) * (z1 - z0), [z0, z1, plotW]);

  const k0 = X.findIndex((x) => x >= z0 - 1e-9);
  const k1 = X.length - 1 - [...X].reverse().findIndex((x) => x <= z1 + 1e-9);
  const shown = (Object.keys(SERIES) as SeriesId[]).filter((s) => on[s]);
  const valAt = useCallback(
    (s: SeriesId, k: number) => (scale === "rep" ? data.rep[s][k] : data.chain[s][k] / data.chain[s][Math.max(0, k0)]),
    [scale, data, k0]
  );

  const [yLo, yHi] = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const s of shown.length ? shown : (["bh"] as SeriesId[]))
      for (let k = k0; k <= k1; k++) {
        const v = valAt(s, k) - 1;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
    const pad = (hi - lo) * 0.08 || 0.05;
    return [lo - pad, hi + pad];
  }, [shown, k0, k1, valAt]);
  const ys = (v: number) => M.t + (1 - (v - yLo) / (yHi - yLo || 1)) * MAIN_H;
  const accTop = M.t + MAIN_H + GAP;
  const ya = (v: number) => accTop + (1 - (v - 0.25) / 0.5) * ACC_H;

  const linePath = (s: SeriesId) => {
    let d = "";
    // A gap between windows in "Each window from $1" (the two windows restart at $1).
    for (let k = k0; k <= k1; k++) {
      const restart = scale === "rep" && k === NV;
      d += `${d === "" || restart ? "M" : "L"}${xs(X[k]).toFixed(1)},${ys(valAt(s, k) - 1).toFixed(1)}`;
    }
    return d;
  };
  const accPath = () => {
    let d = "";
    AX.forEach((x, k) => {
      if (x < z0 || x > z1) return;
      d += `${d === "" ? "M" : "L"}${xs(x).toFixed(1)},${ya(AV[k]).toFixed(1)}`;
    });
    return d;
  };

  /* split read-out */
  const chainAt = (s: SeriesId, at: number) => interp(X, data.chain[s], at)!;
  const side = (from: number, to: number) =>
    to - from < 0.02
      ? null
      : {
          from,
          to,
          bh: chainAt("bh", to) / chainAt("bh", from) - 1,
          st: chainAt("st", to) / chainAt("st", from) - 1,
          wi: chainAt("wi", to) / chainAt("wi", from) - 1,
        };
  const left = side(LO, div);
  const right = side(div, HI);
  const atStudy = Math.abs(div - SPLIT) < 1e-6;
  const splitMsg = atStudy
    ? "This is where the study drew the line: validation on the left, the unseen holdout on the right."
    : div < SPLIT
      ? `You moved the line into the validation years. ${when(div) === "Dec 2023" ? "Dec 2023 now counts" : `Everything from ${when(div)} to Dec 2023 now counts`} as “came next” — but we did see those years while tuning, so in the study they were never unseen.`
      : `You moved the line into the holdout. ${when(div) === "Jan 2024" ? "Jan 2024 now counts" : `Jan 2024 to ${when(div)} now counts`} as “judged on” — in the study the model never saw those days.`;

  const setDivSnap = (v: number) => {
    let d = clamp(v, LO, HI);
    if (plotW && Math.abs(xs(d) - xs(SPLIT)) < 9) d = SPLIT;
    setDiv(d);
  };

  /* what-if read-out */
  const isStudy = share === 100 && bps === 0;
  const dragYear = 1 - Math.pow(1 - (bps / 1e4) * (flip / 100) * (share / 100), 252);
  const hEnd = data.wh[data.wh.length - 1] - 1;
  const vEnd = data.wv[data.wv.length - 1] - 1;
  const hSt = HO.st[HO.st.length - 1] - 1;
  const hBh = HO.bh[HO.bh.length - 1] - 1;
  const vSt = V.st[V.st.length - 1] - 1;
  const whatIfMsg = isStudy
    ? "At these settings the what-if is just the strategy itself, before costs."
    : `Costs at these settings take roughly ${(dragYear * 100).toFixed(1)}% a year off the whole portfolio.${share < 100 ? ` The other ${100 - share}% sits in buy-and-hold.` : ""}`;
  const touchWhatIf = () => setOn((o) => (o.wi ? o : { ...o, wi: true }));

  /* pointer handling on the plot */
  const localX = (e: PointerEvent) => e.clientX - (frameRef.current?.getBoundingClientRect().left ?? 0);
  const onPlotDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const x = clamp(localX(e), M.l, M.l + plotW);
    drag.current = { kind: "brush", x0: x, id: e.pointerId };
    if (e.pointerType === "mouse") setBrush([x, x]);
  };
  const onPlotMove = (e: PointerEvent<HTMLDivElement>) => {
    const x = clamp(localX(e), M.l, M.l + plotW);
    const d = drag.current;
    if (d?.kind === "split") {
      setDivSnap(yrAt(x));
      return;
    }
    if (d?.kind === "brush" && e.pointerType === "mouse") setBrush([d.x0, x]);
    setHover(nearest(X, yrAt(x)));
  };
  const onPlotUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind === "brush" && brush && Math.abs(brush[1] - brush[0]) > 8) {
      const a = yrAt(Math.min(brush[0], brush[1]));
      const b = yrAt(Math.max(brush[0], brush[1]));
      if (b - a > 0.05) setZoom([a, b]);
    }
    setBrush(null);
    if (e.pointerType !== "mouse") setHover(null);
  };
  const onPlotKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    setHover((h) => {
      const cur = h ?? k0;
      if (e.key === "Home") return k0;
      if (e.key === "End") return k1;
      const step = e.shiftKey ? 10 : 1;
      return clamp(cur + (e.key === "ArrowRight" ? step : -step), k0, k1);
    });
  };
  const onSplitKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.25 : 1 / 12;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") setDivSnap(div - step);
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") setDivSnap(div + step);
    else if (e.key === "Home") setDiv(LO);
    else if (e.key === "End") setDiv(HI);
    else return;
    e.preventDefault();
  };

  const zoomed = z0 > LO + 1e-6 || z1 < HI - 1e-6;
  const hk = hover !== null && hover >= k0 && hover <= k1 ? hover : null;
  const acc = hk !== null ? interp(AX, AV, X[hk]) : null;
  const yTicks = niceTicks(yLo, yHi);
  const xTicks = niceTicks(z0, z1, 5).filter((t) => Number.isInteger(t) || z1 - z0 < 2);
  const splitX = xs(div);
  const divNow = Math.round(div * 1000) / 1000;
  const splitInView = div >= z0 - 1e-6 && div <= z1 + 1e-6;

  if (!open) {
    return (
      <div className="mt-6">
        {/* Note 5's marker lives inside the explorer; while it is closed, "Back to text" returns here. */}
        <span id={fnRefId(5)} />
        <Button variant="outline" onClick={() => setOpen(true)} aria-expanded={false} aria-controls="explorer">
          Open the explorer
        </Button>
      </div>
    );
  }

  return (
    <figure id="explorer" className="my-12 scroll-mt-24">
      <header className="flex flex-col gap-4">
        <h3 className="type-h3">Growth of $1, validation and holdout</h3>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Series shown" className="flex flex-wrap gap-2">
            {(Object.keys(SERIES) as SeriesId[]).map((s) => (
              <ToggleChip key={s} color={SERIES[s].color} pressed={on[s]} onPressedChange={(v) => setOn((o) => ({ ...o, [s]: v }))}>
                {SERIES[s].label}
              </ToggleChip>
            ))}
            <ToggleChip color="var(--data-neutral)" pressed={on.acc} onPressedChange={(v) => setOn((o) => ({ ...o, acc: v }))}>
              60-day accuracy
            </ToggleChip>
          </div>
          <SegmentedControl
            aria-label="Where each curve starts at $1"
            value={scale}
            onValueChange={setScale}
            options={[
              { value: "rep", label: "Each window from $1" },
              { value: "edge", label: "From the left edge" },
            ]}
          />
        </div>
      </header>

      {/* Read-out row */}
      <div className="mt-4 flex min-h-12 flex-col gap-0.5 type-caption tabular sm:min-h-6 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-4" aria-live="polite">
        {hk === null ? (
          <span className="text-subtle">Point at the chart, or focus it and use the arrow keys, to read a day.</span>
        ) : (
          <>
            <span className="text-subtle">
              {formatDate(decimalYearToDate(X[hk]))}, {hk < NV ? "validation" : "holdout"}
            </span>
            {shown.map((s) => {
              const v = valAt(s, hk) - 1;
              return (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="inline-block h-0.5 w-4" style={{ background: SERIES[s].color }} />
                  {SERIES[s].label}
                  <span className={cn("font-semibold", v < 0 && "text-data-negative")}>{pct(v)}</span>
                </span>
              );
            })}
            {on.acc && acc !== null && (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="inline-block h-0.5 w-4" style={{ background: "var(--data-neutral)" }} />
                60-day accuracy <span className="font-semibold">{(acc * 100).toFixed(1)}%</span>
              </span>
            )}
          </>
        )}
      </div>

      {/* Plot */}
      <div
        ref={frameRef}
        tabIndex={0}
        role="group"
        aria-label="Fig. 2, growth of $1 over validation and holdout. With this chart focused, the left and right arrow keys step through the stored points."
        className="relative mt-2 touch-pan-y rounded-sm select-none"
        style={{ height: totalH, cursor: "crosshair" }}
        onPointerDown={onPlotDown}
        onPointerMove={onPlotMove}
        onPointerUp={onPlotUp}
        onPointerCancel={() => {
          drag.current = null;
          setBrush(null);
        }}
        onPointerLeave={(e) => {
          if (!drag.current && e.pointerType === "mouse") setHover(null);
        }}
        onDoubleClick={() => setZoom([LO, HI])}
        onKeyDown={onPlotKey}
      >
        {width > 0 && (
          <svg width={width} height={totalH} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              <clipPath id="sx-clip">
                <rect x={M.l} y={0} width={plotW} height={totalH} />
              </clipPath>
            </defs>
            {/* grid and y labels */}
            {yTicks.map((t) => (
              <g key={t}>
                <line x1={M.l} x2={M.l + plotW} y1={ys(t)} y2={ys(t)} stroke={Math.abs(t) < 1e-9 ? "var(--annotation)" : "var(--grid)"} strokeDasharray={Math.abs(t) < 1e-9 ? "4 4" : undefined} />
                <text x={M.l - 8} y={ys(t)} dy="0.32em" textAnchor="end" className="fill-subtle type-caption tabular">
                  {pct(t, 0)}
                </text>
              </g>
            ))}
            <line x1={M.l} x2={M.l} y1={M.t} y2={M.t + MAIN_H} stroke="var(--border-strong)" />
            <line x1={M.l} x2={M.l + plotW} y1={M.t + MAIN_H} y2={M.t + MAIN_H} stroke="var(--border-strong)" />

            {/* window labels */}
            <g clipPath="url(#sx-clip)">
              {X[NV - 1] >= z0 && (
                <text x={Math.max(M.l, xs(LO)) + 8} y={M.t + 4} dy="0.8em" className="fill-muted-foreground type-caption">
                  Validation, 2019–23
                </text>
              )}
              {HO.x[0] <= z1 && (
                <text x={Math.max(M.l, xs(HO.x[0])) + 8} y={M.t + 4} dy="0.8em" className="fill-muted-foreground type-caption">
                  Holdout, 2024–26
                </text>
              )}
              {shown.map((s) => (
                <path
                  key={s}
                  d={linePath(s)}
                  fill="none"
                  stroke={SERIES[s].color}
                  strokeWidth={s === "bh" ? 2 : 1.75}
                  strokeDasharray={SERIES[s].dash}
                />
              ))}
              {showAcc && (
                <>
                  <line x1={M.l} x2={M.l + plotW} y1={ya(0.5)} y2={ya(0.5)} stroke="var(--annotation)" strokeDasharray="4 4" />
                  <path d={accPath()} fill="none" stroke="var(--data-neutral)" strokeWidth={1.5} />
                </>
              )}
              {hk !== null && (
                <g>
                  <line x1={xs(X[hk])} x2={xs(X[hk])} y1={M.t} y2={showAcc ? accTop + ACC_H : M.t + MAIN_H} stroke="var(--border-strong)" />
                  {shown.map((s) => (
                    <circle key={s} cx={xs(X[hk])} cy={ys(valAt(s, hk) - 1)} r={3.5} fill="var(--background)" stroke={SERIES[s].color} strokeWidth={2} />
                  ))}
                </g>
              )}
              {brush && (
                <rect x={Math.min(...brush)} width={Math.abs(brush[1] - brush[0])} y={M.t} height={MAIN_H} fill="var(--accent)" opacity={0.6} />
              )}
            </g>
            {showAcc && (
              <>
                <line x1={M.l} x2={M.l} y1={accTop} y2={accTop + ACC_H} stroke="var(--border-strong)" />
                <line x1={M.l} x2={M.l + plotW} y1={accTop + ACC_H} y2={accTop + ACC_H} stroke="var(--border-strong)" />
                <text x={M.l - 8} y={ya(0.5)} dy="0.32em" textAnchor="end" className="fill-subtle type-caption tabular">
                  50%
                </text>
                {z1 < AX[0] && (
                  <text x={M.l + 8} y={accTop + ACC_H / 2} dy="0.32em" className="fill-subtle type-caption">
                    Accuracy is for the holdout only
                  </text>
                )}
              </>
            )}
            {/* x labels */}
            {xTicks.map((t) => (
              <text key={t} x={xs(t)} y={totalH - 6} textAnchor="middle" className="fill-subtle type-caption tabular">
                {Number.isInteger(t) ? t : when(t)}
              </text>
            ))}
          </svg>
        )}

        {/* Dividing line */}
        {width > 0 && splitInView && (
          <div
            role="slider"
            tabIndex={0}
            aria-label="Dividing line between judged on and came next"
            aria-orientation="horizontal"
            aria-valuemin={LO}
            aria-valuemax={HI}
            aria-valuenow={divNow}
            aria-valuetext={`${when(div)}${atStudy ? ", where the study drew it" : ""}`}
            onKeyDown={onSplitKey}
            onPointerDown={(e) => {
              e.stopPropagation();
              drag.current = { kind: "split", x0: splitX, id: e.pointerId };
              frameRef.current?.setPointerCapture(e.pointerId);
            }}
            className="absolute top-0 -ml-3 flex w-6 cursor-ew-resize justify-center rounded-sm"
            style={{ left: splitX, height: showAcc ? accTop + ACC_H : M.t + MAIN_H }}
          >
            <span aria-hidden className="h-full border-l-2 border-dashed border-annotation" />
            <span aria-hidden className="absolute top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-annotation bg-raised" />
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-muted-foreground tabular" aria-live="polite">
          {zoomed ? `Showing ${when(z0)} to ${when(z1)}` : "Showing everything stored"}. Drag across the chart to zoom.
        </p>
        <Button variant="ghost" onClick={() => setZoom([LO, HI])} disabled={!zoomed}>
          Reset zoom
        </Button>
      </div>

      {/* The dividing line */}
      <section aria-labelledby="sx-split-h" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h4 id="sx-split-h" className="type-h4">
            The dividing line
          </h4>
          <Button variant="ghost" onClick={() => setDiv(SPLIT)} disabled={atStudy}>
            Put it back at Jan 2024
          </Button>
        </div>
        <div className="mt-4 grid gap-6 sm:grid-cols-2" aria-live="polite">
          {[
            ["Judged on", left],
            ["Came next", right],
          ].map(([title, o]) => {
            const s = o as ReturnType<typeof side>;
            return (
              <div key={title as string}>
                <p className="type-small text-muted-foreground tabular">
                  {title as string}
                  {s ? `, ${when(s.from)} to ${when(s.to)}` : ""}
                </p>
                {s ? (
                  <dl className="mt-2 flex flex-col gap-1 tabular">
                    {(["bh", "st", ...(on.wi ? ["wi"] : [])] as SeriesId[]).map((k) => (
                      <div key={k} className="flex items-center gap-2">
                        <span aria-hidden className="inline-block h-0.5 w-4" style={{ background: SERIES[k].color }} />
                        <dt>{SERIES[k].label}</dt>
                        <dd className={cn("ml-auto font-semibold", s[k] < 0 && "text-data-negative")}>{pct(s[k])}</dd>
                      </div>
                    ))}
                    <div className="mt-1 flex gap-2 type-small text-muted-foreground">
                      <dt>Gap</dt>
                      <dd className="ml-auto">{pts(s.st - s.bh)}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-2 text-muted-foreground">Nothing on this side.</p>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-4 max-w-measure text-pretty">{splitMsg}</p>
      </section>

      {/* What-if */}
      <section aria-labelledby="sx-whatif-h" className="mt-10">
        <h4 id="sx-whatif-h" className="type-h4">
          Change one assumption
        </h4>
        <p className="mt-2 max-w-measure text-muted-foreground">
          This is a what-if on the stored curves. Nothing is re-fitted: the forecasts stay exactly as they were.<FootnoteRef n={5} note={note(5)} />{" "}
          The stored curves don’t include the daily positions, so long-only versus long/short can’t be replayed here.
        </p>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <SliderField
            label="Share in the strategy"
            valueText={`${share}%`}
            min={0}
            max={100}
            step={5}
            value={[share]}
            onValueChange={([v]) => {
              setShare(v);
              touchWhatIf();
            }}
            minLabel="0, all buy & hold"
            maxLabel="100, all strategy"
          />
          <SliderField
            label="Cost per position change"
            valueText={`${bps} bps`}
            min={0}
            max={25}
            step={1}
            value={[bps]}
            onValueChange={([v]) => {
              setBps(v);
              touchWhatIf();
            }}
            minLabel="0, as reported"
            maxLabel="25 bps, 0.25%"
          />
          <SliderField
            label="Days the position changes (assumed)"
            valueText={`${flip}%`}
            min={0}
            max={100}
            step={5}
            value={[flip]}
            onValueChange={([v]) => {
              setFlip(v);
              touchWhatIf();
            }}
            minLabel="never"
            maxLabel="every day"
          />
        </div>
        <dl className="mt-6 grid gap-6 sm:grid-cols-2" aria-live="polite">
          <div>
            <dt className="type-small text-muted-foreground">What-if, holdout, Jan 2024 to Jan 2026</dt>
            <dd className={cn("mt-1 type-figure-sm tabular", hEnd < 0 && "text-data-negative")}>{pct(hEnd)}</dd>
            <dd className="mt-1 type-caption text-muted-foreground tabular">
              Strategy {pct(hSt)}, buy and hold {pct(hBh)}
            </dd>
          </div>
          <div>
            <dt className="type-small text-muted-foreground">What-if, validation, Mar 2019 to Dec 2023</dt>
            <dd className={cn("mt-1 type-figure-sm tabular", vEnd < 0 && "text-data-negative")}>{pct(vEnd)}</dd>
            <dd className="mt-1 type-caption text-muted-foreground tabular">Strategy as traced {pct(vSt)}</dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-measure type-small text-muted-foreground" aria-live="polite">
            {whatIfMsg}
          </p>
          <Button
            variant="ghost"
            disabled={isStudy && flip === 50}
            onClick={() => {
              setShare(100);
              setBps(0);
              setFlip(50);
            }}
          >
            Back to the study’s settings
          </Button>
        </div>
      </section>

      <figcaption className="mt-8 max-w-caption type-caption">
        <span className="font-semibold">Fig. 2. </span>
        Growth of $1 across validation and holdout, with rolling 60-day accuracy for the holdout.
        <span className="mt-1 block text-muted-foreground">
          Holdout from the instructor’s daily results; validation traced from our charts. The dashed line is the
          study’s split.
        </span>
      </figcaption>
    </figure>
  );
}
