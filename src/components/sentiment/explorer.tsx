"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { LineSubject } from "@visx/annotation";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows } from "@visx/grid";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { Circle, Line, LinePath } from "@visx/shape";
import { Text } from "@visx/text";
import { bisectLeft, bisector, extent, range } from "@visx/vendor/d3-array";
import { clamp } from "es-toolkit";

import { FigureFrame, type LegendItem } from "@/components/content/figure-frame";
import { SentimentNoteRef, useFigureNumbers, useFigureOrder } from "@/components/sentiment/figure-order";
import { Button } from "@/components/ui/button";
import { SliderField } from "@/components/ui/slider";
import { SegmentedControl } from "@/components/ui/toggle-group";
import { ToggleChip } from "@/components/ui/toggle";
import {
  accuracyRows,
  decimalsFor,
  decimalYearToDate,
  formatDate,
  formatPercent,
  formatPoints,
  holdoutRows,
  validationRows,
} from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/**
 * Fig. 2, "Growth of $1, explorer": the validation and holdout curves on one timeline, for reading closely.
 * It opens on request ("Open the explorer"); the figures after it renumber so numbers follow the page (figure-order.tsx). Drawn with visx (scales, LinePath, GridRows, axes, LineSubject for
 * the reference lines and the dividing line). Pointer handling is our own: one surface serves the crosshair and
 * the dividing line.
 *
 *  - Read any point: hover or slide a finger. The plot's aria-label states the end values.
 *  - The dividing line between "judged on" and "came next": drag it (snaps to the study's split), or focus it
 *    and use the arrow keys (one month per press, no snapping).
 *  - What-if on the stored curves (note 8): share in the strategy, a cost per position change, and the assumed
 *    share of days the position changes. Nothing is re-fitted. Same formula as the old page.
 *  - Screen readers hear the dividing line and the what-if once a drag or slider is released, not on every step.
 */

type SeriesId = "bh" | "st" | "wi";
type Scale = "rep" | "edge";

const SERIES: Record<SeriesId, { label: string; color: string; dash?: string }> = {
  bh: { label: "Buy and hold", color: "var(--series-1)" },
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
/** Keys that move the dividing line (see onSplitKey). */
const SPLIT_KEYS = new Set(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp", "Home", "End"]);
const AX = accuracyRows.map((r) => r.year);
const AV = accuracyRows.map((r) => r.accuracy);
// Index runs to draw: "Each period starts at $1" breaks the line between the two windows.
const RUNS = { rep: [range(NV), range(NV, X.length)], edge: [range(X.length)] } as const;
const ACC_IDX = range(AX.length);
/** Index of the stored point nearest a year (X is ascending). */
const nearest = bisector<number, number>((x) => x).center;

/** What-if on one window's stored curve (old page, note 8). */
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

/** The sentence under the what-if figures. */
function whatIfText(share: number, bps: number, flip: number): string {
  if (share === 100 && bps === 0) return "At these settings the what-if is just the strategy itself, before costs.";
  const rest = share < 100 ? ` The other ${100 - share}% sits in buy and hold.` : "";
  if (bps === 0) return `No trading costs.${rest}`;
  const dragYear = 1 - Math.pow(1 - (bps / 1e4) * (flip / 100) * (share / 100), 252);
  return `Costs at these settings take about ${(dragYear * 100).toFixed(1)}% a year off the whole portfolio.${rest}`;
}

/** Linear interpolation of vs over the ascending xs (binary search); null outside the range. */
function interp(xs: readonly number[], vs: readonly number[], at: number): number | null {
  if (at < xs[0] - 1e-6 || at > xs[xs.length - 1] + 1e-6) return null;
  const k = Math.max(1, bisectLeft(xs, at));
  if (k === xs.length) return vs[vs.length - 1];
  const t = (at - xs[k - 1]) / (xs[k] - xs[k - 1] || 1);
  return vs[k - 1] + (vs[k] - vs[k - 1]) * t;
}

const pct = (v: number) => formatPercent(v, 1);
/** A signed percent in running text: red when negative (a real minus comes from pct). */
const Signed = ({ v }: { v: number }) => <span className={cn(v < 0 && "text-data-negative")}>{pct(v)}</span>;
const when = (yr: number) => formatDate(decimalYearToDate(yr), "month");

/** x ticks: whole years, thinned to fit the plot width. */
function yearTicks(plotW: number): number[] {
  const max = Math.max(2, Math.floor(plotW / 56));
  const span = Math.floor(HI) - Math.ceil(LO) + 1;
  const step = Math.max(1, Math.ceil(span / max));
  const values: number[] = [];
  for (let y = Math.ceil(LO); y <= HI + 1e-9; y += step) values.push(y);
  return values;
}

/* ---------------------------------------------------------------- layout */

const MAIN_H = 300;
const ACC_H = 84;
const GAP = 16;
const M = { l: 52, r: 12, t: 12, b: 28 };
const TICK_TEXT = { className: "fill-subtle type-caption tabular", fontFamily: "inherit" } as const;

const LEGEND: LegendItem[] = [
  { label: "Buy and hold", color: "var(--series-1)" },
  { label: "Strategy", color: "var(--series-2)" },
  { label: "What-if", color: "var(--series-3)", kind: "dashed" },
  { label: "60-day accuracy", color: "var(--data-neutral)" },
  { label: "The study's split, and the $1 and 50% reference lines", color: "var(--annotation)", kind: "dashed" },
];

export function Explorer() {
  const { explorerOpen: open, setExplorerOpen: setOpen } = useFigureOrder();
  const rootRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef(false);

  useEffect(() => {
    if (open && focusOnOpen.current) {
      focusOnOpen.current = false;
      // Focus the figure title (FigureFrame renders it); tabindex -1 makes it a quiet programmatic target.
      const h = rootRef.current?.querySelector<HTMLElement>("figure > header :is(h2, h3, h4, p)");
      if (h) {
        h.tabIndex = -1;
        h.focus();
      }
    }
  }, [open]);

  // A link to the explorer's section ("Try a cost in the explorer") opens it as it lands, as the button would.
  // Capture phase, so the explorer is laid out before HashLinks scrolls to and focuses the section; a page opened
  // at #explore opens it too.
  useEffect(() => {
    if (open) return;
    if (window.location.hash === "#explore") setOpen(true);
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      const url = new URL(a.href, window.location.href);
      if (url.hash === "#explore" && url.pathname === window.location.pathname) flushSync(() => setOpen(true));
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [open, setOpen]);

  if (!open) {
    return (
      <div className="mt-6">
        <Button
          variant="outline"
          onClick={() => {
            focusOnOpen.current = true;
            setOpen(true);
          }}
        >
          Open the explorer
        </Button>
      </div>
    );
  }
  return (
    <div ref={rootRef}>
      <ExplorerFigure />
    </div>
  );
}

function ExplorerFigure() {
  const [on, setOn] = useState<Record<SeriesId | "acc", boolean>>({ bh: true, st: true, wi: false, acc: true });
  const [scale, setScale] = useState<Scale>("rep");
  const [div, setDiv] = useState(SPLIT);
  const [share, setShare] = useState(100);
  const [bps, setBps] = useState(0);
  const [flip, setFlip] = useState(50);
  const [hover, setHover] = useState<number | null>(null);
  // Screen-reader summary, set when a drag, key press or slider move is finished.
  const [announce, setAnnounce] = useState("");

  const frameRef = useRef<HTMLDivElement>(null);
  const splitHandleRef = useRef<HTMLDivElement>(null);
  const whatIfRef = useRef<HTMLElement>(null);
  const { explorer: figNumber } = useFigureNumbers();
  const { parentRef, width } = useParentSize<HTMLDivElement>({ debounceTime: 0, externalRef: frameRef });
  // Set while the dividing line is being dragged.
  const dragging = useRef(false);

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
  const accTop = M.t + MAIN_H + GAP;
  const plotBottom = showAcc ? accTop + ACC_H : M.t + MAIN_H;
  const totalH = plotBottom + M.b;
  const xScale = useMemo(() => scaleLinear<number>({ domain: [LO, HI], range: [M.l, M.l + plotW] }), [plotW]);
  const yrAt = useCallback((px: number) => xScale.invert(px), [xScale]);

  const shown = useMemo(() => (Object.keys(SERIES) as SeriesId[]).filter((s) => on[s]), [on]);
  const valAt = useCallback(
    (s: SeriesId, k: number) => (scale === "rep" ? data.rep[s][k] : data.chain[s][k] / data.chain[s][0]),
    [scale, data]
  );

  const yScale = useMemo(() => {
    const series: readonly SeriesId[] = shown.length ? shown : ["bh"];
    const [min = 0, max = 0] = extent(series.flatMap((s) => X.map((_, k) => valAt(s, k) - 1)));
    const lo = Math.min(min, 0);
    const hi = Math.max(max, 0);
    const pad = (hi - lo) * 0.08 || 0.05;
    return scaleLinear<number>({ domain: [lo - pad, hi + pad], range: [M.t + MAIN_H, M.t] });
  }, [shown, valAt]);
  const accScale = useMemo(() => scaleLinear<number>({ domain: [0.25, 0.75], range: [accTop + ACC_H, accTop] }), [accTop]);

  const yTicks = yScale.ticks(4);
  // Decimals the tick step needs (2.5% -> 1).
  const yDigits = decimalsFor((yTicks.length > 1 ? yTicks[1] - yTicks[0] : 1) * 100);
  const xTicks = yearTicks(plotW);
  const runs = RUNS[scale];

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
  // The left side ends at the last stored point before the line (validation ends in Dec 2023, not Jan 2024).
  const lastBefore = (at: number) => X[bisectLeft(X, at - 1e-9) - 1] ?? LO;
  const atStudy = Math.abs(div - SPLIT) < 1e-6;
  const splitMsg = atStudy
    ? "This is where the study drew the line: validation on the left, the unseen holdout on the right."
    : div < SPLIT
      ? `You moved the line into the validation years. ${when(div) === "Dec 2023" ? "Dec 2023 is" : `Everything from ${when(div)} to Dec 2023 is`} now right of the line, with the holdout. We tuned the model on those years, so in the study they were not unseen.`
      : `You moved the line into the holdout. ${when(div) === "Jan 2024" ? "Jan 2024 is" : `Jan 2024 to ${when(div)} is`} now left of the line, with validation, although in the study the model never saw those days.`;

  const setDivSnap = (v: number) => {
    let d = clamp(v, LO, HI);
    if (plotW && Math.abs(xScale(d) - xScale(SPLIT)) < 9) d = SPLIT;
    setDiv(d);
  };

  /* what-if read-out */
  const isStudy = share === 100 && bps === 0;
  const hEnd = data.wh[data.wh.length - 1] - 1;
  const vEnd = data.wv[data.wv.length - 1] - 1;
  const hSt = HO.st[HO.st.length - 1] - 1;
  const hBh = HO.bh[HO.bh.length - 1] - 1;
  const vSt = V.st[V.st.length - 1] - 1;
  const vBh = V.bh[V.bh.length - 1] - 1;
  const whatIfMsg = whatIfText(share, bps, flip);
  type Knobs = { share: number; bps: number; flip: number };
  const announceWhatIf = (k: Partial<Knobs>) => {
    const { share: sh, bps: b, flip: f } = { share, bps, flip, ...k };
    const h = whatIf(HO, sh / 100, b, f / 100).at(-1)! - 1;
    const v = whatIf(V, sh / 100, b, f / 100).at(-1)! - 1;
    setAnnounce(`What-if over the holdout ${pct(h)}, over validation ${pct(v)}. ${whatIfText(sh, b, f)}`);
  };
  const announceSplit = () => setAnnounce(`Dividing line at ${when(div)}. ${splitMsg}`);
  const touchWhatIf = () => setOn((o) => (o.wi ? o : { ...o, wi: true }));

  /* pointer handling on the plot */
  const localX = (e: PointerEvent) => e.clientX - (frameRef.current?.getBoundingClientRect().left ?? 0);
  const onPlotDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setHover(nearest(X, yrAt(clamp(localX(e), M.l, M.l + plotW))));
  };
  const onPlotMove = (e: PointerEvent<HTMLDivElement>) => {
    const x = clamp(localX(e), M.l, M.l + plotW);
    if (dragging.current) {
      setDivSnap(yrAt(x));
      return;
    }
    setHover(nearest(X, yrAt(x)));
  };
  const onPlotUp = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) announceSplit();
    dragging.current = false;
    if (e.pointerType !== "mouse") setHover(null);
  };
  const onSplitKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = 1 / 12;
    // Keyboard moves never snap: every month is reachable.
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") setDiv(clamp(div - step, LO, HI));
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") setDiv(clamp(div + step, LO, HI));
    else if (e.key === "Home") setDiv(LO);
    else if (e.key === "End") setDiv(HI);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  // Announce only after a key that moves the line (not Tab arriving, Shift or letters).
  const onSplitKeyUp = (e: KeyboardEvent<HTMLDivElement>) => {
    if (SPLIT_KEYS.has(e.key)) announceSplit();
  };

  const hk = hover;
  const acc = hk !== null ? interp(AX, AV, X[hk]) : null;
  const splitX = xScale(div);
  const divNow = Math.round(div * 1000) / 1000;

  // Window labels: shortened when the space to the right is tight.
  const valLabelX = Math.max(M.l, xScale(LO)) + 8;
  const hoLabelX = Math.max(M.l, xScale(SPLIT)) + 8;
  const valLabel = Math.min(xScale(SPLIT), M.l + plotW) - valLabelX > 160 ? "Validation, 2019 to 2023" : "Validation";
  const hoLabel = M.l + plotW - hoLabelX > 150 ? "Holdout, 2024 to 2026" : "Holdout";

  return (
    <FigureFrame
      id="explorer"
      number={figNumber}
      title="Growth of $1, explorer"
      legend={LEGEND}
      caption="Growth of $1 across validation and holdout, with rolling 60-day accuracy for the holdout. The dashed vertical line is the study's split."
      source="Holdout from the instructor's daily results; validation traced from the chart in our deck."
      controls={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Series shown" className="flex flex-wrap gap-2">
            {(Object.keys(SERIES) as SeriesId[]).map((s) => (
              <ToggleChip
                key={s}
                color={SERIES[s].color}
                pressed={on[s]}
                // At least one growth line stays on, so the plot is never empty.
                disabled={on[s] && shown.length === 1}
                onPressedChange={(v) => setOn((o) => ({ ...o, [s]: v }))}
              >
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
              // Shorter labels below 640px, so the control fits a 320px screen.
              {
                value: "rep",
                label: (
                  <>
                    <span className="sm:hidden">Each from $1</span>
                    <span className="hidden sm:inline">Each period starts at $1</span>
                  </>
                ),
              },
              {
                value: "edge",
                label: (
                  <>
                    <span className="sm:hidden">All from left</span>
                    <span className="hidden sm:inline">All start at the left edge</span>
                  </>
                ),
              },
            ]}
          />
        </div>
      }
    >
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {/* Read-out row (pointer only; the plot's aria-label carries the end values) */}
      <div className="flex min-h-12 flex-col gap-0.5 type-caption tabular sm:min-h-6 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-4">
        {hk === null ? (
          <span className="text-subtle">Point at the chart to read a day.</span>
        ) : (
          <>
            <span className="text-subtle">
              {hk < NV ? `${when(X[hk])}, validation` : `${formatDate(decimalYearToDate(X[hk]))}, holdout`}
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
        ref={parentRef}
        role="group"
        aria-label={`Fig. ${figNumber}, growth of $1 over validation and holdout. Over the holdout, Jan 2024 to Jan 2026, the strategy ended at ${pct(hSt)} and buy and hold at ${pct(hBh)}. Over validation, Mar 2019 to Dec 2023, the strategy as traced ended at ${pct(vSt)} and buy and hold at ${pct(vBh)}.`}
        className="relative mt-2 touch-pan-y rounded-sm select-none"
        style={{ height: totalH, cursor: "crosshair" }}
        onPointerDown={onPlotDown}
        onPointerMove={onPlotMove}
        onPointerUp={onPlotUp}
        onPointerCancel={() => {
          dragging.current = false;
          setHover(null);
        }}
        onLostPointerCapture={() => {
          dragging.current = false;
        }}
        onPointerLeave={(e) => {
          if (!dragging.current && e.pointerType === "mouse") setHover(null);
        }}
      >
        {width > 0 && (
          <svg width={width} height={totalH} aria-hidden className="absolute inset-0 overflow-visible">
            <defs>
              <clipPath id="sx-clip">
                <rect x={M.l} y={0} width={plotW} height={totalH} />
              </clipPath>
            </defs>

            {/* grid, axes */}
            <GridRows scale={yScale} left={M.l} width={plotW} tickValues={yTicks.filter((t) => t !== 0)} stroke="var(--grid)" />
            <LineSubject orientation="horizontal" y={yScale(0)} min={M.l} max={M.l + plotW} stroke="var(--annotation)" strokeDasharray="4 4" strokeWidth={1} />
            <AxisLeft
              scale={yScale}
              left={M.l}
              tickValues={yTicks}
              tickFormat={(v) => formatPercent(Number(v), yDigits)}
              hideTicks
              stroke="var(--border-strong)"
              tickLabelProps={{ ...TICK_TEXT, dx: -8, dy: "0.32em", textAnchor: "end" }}
            />
            <Line from={{ x: M.l, y: M.t + MAIN_H }} to={{ x: M.l + plotW, y: M.t + MAIN_H }} stroke="var(--border-strong)" />

            <g clipPath="url(#sx-clip)">
              {/* window labels */}
              <Text x={valLabelX} y={M.t + 4} verticalAnchor="start" {...TICK_TEXT} className="fill-muted-foreground type-caption">
                {valLabel}
              </Text>
              <Text x={hoLabelX} y={M.t + 4} verticalAnchor="start" {...TICK_TEXT} className="fill-muted-foreground type-caption">
                {hoLabel}
              </Text>
              {shown.map((s) =>
                runs.map((run, i) =>
                  run.length > 1 ? (
                    <LinePath<number>
                      key={`${s}${i}`}
                      data={run}
                      x={(k) => xScale(X[k])}
                      y={(k) => yScale(valAt(s, k) - 1)}
                      stroke={SERIES[s].color}
                      strokeWidth={s === "bh" ? 2 : 1.75}
                      strokeDasharray={SERIES[s].dash}
                      strokeLinejoin="round"
                    />
                  ) : null
                )
              )}
              {showAcc && (
                <>
                  <LineSubject orientation="horizontal" y={accScale(0.5)} min={M.l} max={M.l + plotW} stroke="var(--annotation)" strokeDasharray="4 4" strokeWidth={1} />
                  {ACC_IDX.length > 1 && (
                    <LinePath<number>
                      data={ACC_IDX}
                      x={(k) => xScale(AX[k])}
                      y={(k) => accScale(AV[k])}
                      stroke="var(--data-neutral)"
                      strokeWidth={1.5}
                    />
                  )}
                </>
              )}
              <LineSubject
                orientation="vertical"
                x={splitX}
                min={M.t}
                max={plotBottom}
                stroke="var(--annotation)"
                strokeWidth={2}
                strokeDasharray="5 4"
              />
              {hk !== null && (
                <g>
                  <Line from={{ x: xScale(X[hk]), y: M.t }} to={{ x: xScale(X[hk]), y: plotBottom }} stroke="var(--border-strong)" />
                  {shown.map((s) => (
                    <Circle key={s} cx={xScale(X[hk])} cy={yScale(valAt(s, hk) - 1)} r={3.5} fill="var(--background)" stroke={SERIES[s].color} strokeWidth={2} />
                  ))}
                </g>
              )}
            </g>

            {showAcc && (
              <>
                <AxisLeft
                  scale={accScale}
                  left={M.l}
                  tickValues={[0.5]}
                  tickFormat={() => "50%"}
                  hideTicks
                  stroke="var(--border-strong)"
                  tickLabelProps={{ ...TICK_TEXT, dx: -8, dy: "0.32em", textAnchor: "end" }}
                />
                <Line from={{ x: M.l, y: accTop + ACC_H }} to={{ x: M.l + plotW, y: accTop + ACC_H }} stroke="var(--border-strong)" />
              </>
            )}

            <AxisBottom
              scale={xScale}
              top={plotBottom}
              tickValues={xTicks}
              tickFormat={(t) => String(Math.round(Number(t)))}
              hideAxisLine
              hideTicks
              tickLabelProps={{ ...TICK_TEXT, dy: "0.6em", textAnchor: "middle" }}
            />
          </svg>
        )}

        {/* Dividing line: the handle (the line itself is drawn in the SVG) */}
        {width > 0 && (
          <div
            ref={splitHandleRef}
            role="slider"
            tabIndex={0}
            aria-label="Dividing line between validation and holdout"
            aria-orientation="horizontal"
            aria-valuemin={LO}
            aria-valuemax={HI}
            aria-valuenow={divNow}
            aria-valuetext={`${when(div)}${atStudy ? ", where the study drew it" : ""}`}
            onKeyDown={onSplitKey}
            onKeyUp={onSplitKeyUp}
            onPointerDown={(e) => {
              e.stopPropagation();
              dragging.current = true;
              frameRef.current?.setPointerCapture(e.pointerId);
            }}
            className="absolute top-0 -ml-3 flex w-6 cursor-ew-resize justify-center rounded-sm"
            style={{ left: splitX, height: plotBottom }}
          >
            <span aria-hidden className="absolute top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-annotation bg-raised" />
          </div>
        )}
      </div>

      {/* The dividing line */}
      <section aria-labelledby="sx-split-h" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h4 id="sx-split-h" className="type-h4">
            The dividing line
          </h4>
          <Button
            variant="ghost"
            disabled={atStudy}
            onClick={() => {
              flushSync(() => setDiv(SPLIT));
              // The button is now disabled: focus the line itself.
              splitHandleRef.current?.focus();
              setAnnounce(`Dividing line at ${when(SPLIT)}, where the study drew it.`);
            }}
          >
            Put it back at Jan 2024
          </Button>
        </div>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          {(
            [
              ["Left of the line", left, left ? when(left.from) : "", left ? when(lastBefore(left.to)) : ""],
              ["Right of the line", right, right ? when(right.from) : "", right ? when(right.to) : ""],
            ] as const
          ).map(([title, s, from, to]) => (
            <div key={title}>
              <p className="type-small text-muted-foreground tabular">
                {title}
                {s ? `, ${from} to ${to}` : ""}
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
                    <dt>Strategy minus buy and hold</dt>
                    <dd className={cn("ml-auto", s.st - s.bh < 0 && "text-data-negative")}>{formatPoints(s.st - s.bh)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-muted-foreground">Nothing on this side.</p>
              )}
            </div>
          ))}
        </div>
        <p className="mt-4 max-w-measure text-pretty">{splitMsg}</p>
      </section>

      {/* What-if */}
      <section ref={whatIfRef} aria-labelledby="sx-whatif-h" className="mt-10">
        <h4 id="sx-whatif-h" className="type-h4">
          Change the assumptions
        </h4>
        <p className="mt-2 max-w-measure text-muted-foreground">
          This is a what-if on the stored curves. The model is not re-trained: its forecasts stay exactly as they were.<SentimentNoteRef n={8} />{" "}
          The stored curves don&apos;t include the daily positions, so long-only versus long/short can&apos;t be replayed here.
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
            onValueCommit={([v]) => announceWhatIf({ share: v })}
            minLabel="0, all buy and hold"
            maxLabel="100, all strategy"
          />
          <SliderField
            label="Cost per position change, in basis points (bps)"
            valueText={`${bps} bps`}
            min={0}
            max={25}
            step={1}
            value={[bps]}
            onValueChange={([v]) => {
              setBps(v);
              touchWhatIf();
            }}
            onValueCommit={([v]) => announceWhatIf({ bps: v })}
            minLabel="0, as reported"
            maxLabel="25 basis points, 0.25%"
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
            onValueCommit={([v]) => announceWhatIf({ flip: v })}
            minLabel="never"
            maxLabel="every day"
          />
        </div>
        <dl className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <dt className="type-small text-muted-foreground">What-if, holdout, Jan 2024 to Jan 2026</dt>
            <dd className={cn("mt-1 type-figure-sm tabular", hEnd < 0 && "text-data-negative")}>{pct(hEnd)}</dd>
            <dd className="mt-1 type-caption text-muted-foreground tabular">
              Strategy <Signed v={hSt} />, buy and hold <Signed v={hBh} />
            </dd>
          </div>
          <div>
            <dt className="type-small text-muted-foreground">What-if, validation, Mar 2019 to Dec 2023</dt>
            <dd className={cn("mt-1 type-figure-sm tabular", vEnd < 0 && "text-data-negative")}>{pct(vEnd)}</dd>
            <dd className="mt-1 type-caption text-muted-foreground tabular">Strategy as traced <Signed v={vSt} /></dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-measure type-small text-muted-foreground">
            {whatIfMsg}
          </p>
          <Button
            variant="ghost"
            disabled={isStudy && flip === 50 && !on.wi}
            onClick={() => {
              // The study's settings: no what-if series. The button then disables itself, so focus the first slider.
              whatIfRef.current?.querySelector<HTMLElement>('[role="slider"]')?.focus();
              setShare(100);
              setBps(0);
              setFlip(50);
              setOn((o) => ({ ...o, wi: false }));
              setAnnounce("Back to the study's settings. The what-if is off.");
            }}
          >
            Back to the study&apos;s settings
          </Button>
        </div>
      </section>

    </FigureFrame>
  );
}
