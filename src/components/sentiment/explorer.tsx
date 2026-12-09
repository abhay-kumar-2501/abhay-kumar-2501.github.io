"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { flushSync } from "react-dom";
import { LineSubject } from "@visx/annotation";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows } from "@visx/grid";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { Bar, Circle, Line, LinePath } from "@visx/shape";
import { Text } from "@visx/text";

import { FigureFrame, type LegendItem } from "@/components/content/figure-frame";
import { fnRefId } from "@/components/content/footnote-ids";
import { SentimentNoteRef, useFigureNumbers, useFigureOrder } from "@/components/sentiment/figure-order";
import { Button } from "@/components/ui/button";
import { SliderField } from "@/components/ui/slider";
import { SegmentedControl } from "@/components/ui/toggle-group";
import { ToggleChip } from "@/components/ui/toggle";
import { accuracyRows, decimalYearToDate, formatDate, holdoutRows, MINUS, validationRows } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/**
 * Fig. 2, "Growth of $1, explorer": the validation and holdout curves on one timeline, for reading closely.
 * It opens on request ("Open the explorer"); the figures after it renumber so numbers follow the page (figure-order.tsx). Drawn with visx (scales, LinePath, GridRows, axes, LineSubject for
 * the reference lines and the dividing line, Bar for the zoom brush). Pointer handling is our own: one surface
 * serves the crosshair, the drag-to-zoom brush and the dividing line, which @visx/brush's persistent selection
 * does not model.
 *
 *  - Read any point: hover, slide a finger, or focus the plot and use the arrow keys.
 *  - Zoom: drag across the plot; double-click or "Reset zoom" to go back. The brush ends on release anywhere
 *    (pointer capture).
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
const AX = accuracyRows.map((r) => r.year);
const AV = accuracyRows.map((r) => r.accuracy);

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

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function interp(xs: readonly number[], vs: readonly number[], at: number): number | null {
  if (at < xs[0] - 1e-6 || at > xs[xs.length - 1] + 1e-6) return null;
  for (let k = 1; k < xs.length; k++) if (xs[k] >= at) return lerp(vs[k - 1], vs[k], (at - xs[k - 1]) / (xs[k] - xs[k - 1] || 1));
  return vs[vs.length - 1];
}

const pct = (v: number, d = 1) => `${v < 0 ? MINUS : v > 0 ? "+" : ""}${Math.abs(v * 100).toFixed(d)}%`;
/** A signed percent in running text: red when negative (a real minus comes from pct). */
const Signed = ({ v }: { v: number }) => <span className={cn(v < 0 && "text-data-negative")}>{pct(v)}</span>;
const pts = (v: number) => `${v < 0 ? MINUS : v > 0 ? "+" : ""}${Math.abs(v * 100).toFixed(1)} points`;
const when = (yr: number) => formatDate(decimalYearToDate(yr), "month");

/** Decimals a percentage tick step needs (2.5% -> 1). */
function digitsFor(step: number) {
  const p = Math.abs(step * 100);
  for (let d = 0; d < 3; d++) if (Math.abs(Math.round(p * 10 ** d) - p * 10 ** d) < 1e-6) return d;
  return 2;
}

/** x ticks: whole years when the view spans two years or more, otherwise month starts. */
function timeTicks(z0: number, z1: number, plotW: number): { values: number[]; label: (t: number) => string } {
  if (z1 - z0 >= 2) {
    const max = Math.max(2, Math.floor(plotW / 56));
    const span = Math.floor(z1) - Math.ceil(z0) + 1;
    const step = Math.max(1, Math.ceil(span / max));
    const values: number[] = [];
    for (let y = Math.ceil(z0); y <= z1 + 1e-9; y += step) values.push(y);
    return { values, label: (t) => String(Math.round(t)) };
  }
  const max = Math.max(2, Math.floor(plotW / 84));
  const months = Math.ceil((z1 - z0) * 12);
  const step = [1, 2, 3, 6, 12].find((s) => months / s <= max) ?? 12;
  const values: number[] = [];
  for (let m = Math.ceil(z0 * 12 - 1e-9); m / 12 <= z1 + 1e-9; m++) {
    if (((m % 12) + 12) % step === 0) values.push(m / 12);
  }
  return { values, label: (t) => when(t + 1e-6) };
}

/* ---------------------------------------------------------------- layout */

const MAIN_H = 300;
const ACC_H = 84;
const GAP = 16;
const M = { l: 52, r: 12, t: 12, b: 28 };
const TICK_TEXT = { className: "fill-subtle type-caption tabular", fontFamily: "inherit" } as const;

function nearest(xs: readonly number[], v: number) {
  let best = 0;
  for (let k = 1; k < xs.length; k++) if (Math.abs(xs[k] - v) < Math.abs(xs[best] - v)) best = k;
  return best;
}

const range = (a: number, b: number) => (b < a ? [] : Array.from({ length: b - a + 1 }, (_, i) => a + i));

const LEGEND: LegendItem[] = [
  { label: "Buy and hold", color: "var(--series-1)" },
  { label: "Strategy", color: "var(--series-2)" },
  { label: "What-if", color: "var(--series-3)", kind: "dashed" },
  { label: "60-day accuracy", color: "var(--data-neutral)" },
  { label: "The study's split, and $1 or 50%", color: "var(--annotation)", kind: "dashed" },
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

  if (!open) {
    return (
      <div className="mt-6">
        {/* The what-if note's marker lives inside the explorer; while it is closed (note 8), "Back to text" returns here. */}
        <span id={fnRefId(8)} />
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
  const [zoom, setZoom] = useState<[number, number]>([LO, HI]);
  const [div, setDiv] = useState(SPLIT);
  const [share, setShare] = useState(100);
  const [bps, setBps] = useState(0);
  const [flip, setFlip] = useState(50);
  const [hover, setHover] = useState<number | null>(null);
  const [kbd, setKbd] = useState(false);
  const [brush, setBrush] = useState<[number, number] | null>(null);
  // Screen-reader summary, set when a drag, key press or slider move is finished.
  const [announce, setAnnounce] = useState("");

  const frameRef = useRef<HTMLDivElement>(null);
  const splitHandleRef = useRef<HTMLDivElement>(null);
  const splitHeadingRef = useRef<HTMLHeadingElement>(null);
  const whatIfRef = useRef<HTMLElement>(null);
  const { explorer: figNumber } = useFigureNumbers();
  const { parentRef, width } = useParentSize<HTMLDivElement>({ debounceTime: 0, externalRef: frameRef });
  const drag = useRef<{ kind: "brush" | "split"; x0: number; id: number } | null>(null);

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
  const [z0, z1] = zoom;

  const xScale = useMemo(() => scaleLinear<number>({ domain: [z0, z1], range: [M.l, M.l + plotW] }), [z0, z1, plotW]);
  const yrAt = useCallback((px: number) => xScale.invert(px), [xScale]);

  const k0 = X.findIndex((x) => x >= z0 - 1e-9);
  const k1 = X.length - 1 - [...X].reverse().findIndex((x) => x <= z1 + 1e-9);
  const shown = useMemo(() => (Object.keys(SERIES) as SeriesId[]).filter((s) => on[s]), [on]);
  const valAt = useCallback(
    (s: SeriesId, k: number) => (scale === "rep" ? data.rep[s][k] : data.chain[s][k] / data.chain[s][Math.max(0, k0)]),
    [scale, data, k0]
  );

  const yScale = useMemo(() => {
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
    return scaleLinear<number>({ domain: [lo - pad, hi + pad], range: [M.t + MAIN_H, M.t] });
  }, [shown, k0, k1, valAt]);
  const accScale = useMemo(() => scaleLinear<number>({ domain: [0.25, 0.75], range: [accTop + ACC_H, accTop] }), [accTop]);

  const yTicks = yScale.ticks(4);
  const yDigits = digitsFor(yTicks.length > 1 ? yTicks[1] - yTicks[0] : 1);
  const xTicks = timeTicks(z0, z1, plotW);

  // Index runs to draw; "Each window from $1" breaks the line between the two windows.
  const runs = scale === "rep" ? [range(k0, Math.min(k1, NV - 1)), range(Math.max(k0, NV), k1)] : [range(k0, k1)];
  const accIdx = AX.map((_, k) => k).filter((k) => AX[k] >= z0 && AX[k] <= z1);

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
  const lastBefore = (at: number) => X.filter((x) => x < at - 1e-9).at(-1) ?? LO;
  const atStudy = Math.abs(div - SPLIT) < 1e-6;
  const splitMsg = atStudy
    ? "This is where the study drew the line: validation on the left, the unseen holdout on the right."
    : div < SPLIT
      ? `You moved the line into the validation years. ${when(div) === "Dec 2023" ? "Dec 2023 now counts" : `Everything from ${when(div)} to Dec 2023 now counts`} as "came next". We did see those years while tuning, so in the study they were never unseen.`
      : `You moved the line into the holdout. ${when(div) === "Jan 2024" ? "Jan 2024 now counts" : `Jan 2024 to ${when(div)} now counts`} as "judged on", although in the study the model never saw those days.`;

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
  const endDrag = () => {
    drag.current = null;
    setBrush(null);
  };
  const onPlotDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const x = clamp(localX(e), M.l, M.l + plotW);
    drag.current = { kind: "brush", x0: x, id: e.pointerId };
    if (e.pointerType === "mouse" || e.pointerType === "pen") {
      // Keep receiving moves and the release even outside the plot, so the brush always ends.
      e.currentTarget.setPointerCapture(e.pointerId);
      setBrush([x, x]);
    }
    setKbd(false);
  };
  const onPlotMove = (e: PointerEvent<HTMLDivElement>) => {
    const x = clamp(localX(e), M.l, M.l + plotW);
    const d = drag.current;
    if (d?.kind === "split") {
      setDivSnap(yrAt(x));
      return;
    }
    if (d?.kind === "brush" && brush) setBrush([d.x0, x]);
    setKbd(false);
    setHover(nearest(X, yrAt(x)));
  };
  const onPlotUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d?.kind === "split") announceSplit();
    if (d?.kind === "brush" && brush && Math.abs(brush[1] - brush[0]) > 8) {
      const a = yrAt(Math.min(brush[0], brush[1]));
      const b = yrAt(Math.max(brush[0], brush[1]));
      if (b - a > 0.05) setZoom([a, b]);
    }
    endDrag();
    if (e.pointerType !== "mouse") setHover(null);
  };
  const onPlotKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // Keys pressed on the dividing line belong to it.
    if (e.target !== e.currentTarget) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    setKbd(true);
    setHover((h) => {
      if (e.key === "Home") return k0;
      if (e.key === "End" || h === null) return k1;
      const step = e.shiftKey ? 10 : 1;
      return clamp(h + (e.key === "ArrowRight" ? step : -step), k0, k1);
    });
  };
  const onPlotBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    setHover(null);
    setKbd(false);
  };
  const onPlotDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('[role="slider"]')) return;
    setZoom([LO, HI]);
  };
  const onSplitKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.25 : 1 / 12;
    // Keyboard moves never snap: every month is reachable.
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") setDiv(clamp(div - step, LO, HI));
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") setDiv(clamp(div + step, LO, HI));
    else if (e.key === "Home") setDiv(LO);
    else if (e.key === "End") setDiv(HI);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onSplitKeyUp = () => announceSplit();

  const zoomed = z0 > LO + 1e-6 || z1 < HI - 1e-6;
  const hk = hover !== null && hover >= k0 && hover <= k1 ? hover : null;
  const acc = hk !== null ? interp(AX, AV, X[hk]) : null;
  const splitX = xScale(div);
  const divNow = Math.round(div * 1000) / 1000;
  const splitInView = div >= z0 - 1e-6 && div <= z1 + 1e-6;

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
      source="Holdout from the instructor's daily results; validation traced from our charts."
      controls={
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
      }
    >
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {/* Read-out row: announced only while the keyboard drives it */}
      <div
        className="flex min-h-12 flex-col gap-0.5 type-caption tabular sm:min-h-6 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-4"
        aria-live={kbd ? "polite" : "off"}
      >
        {hk === null ? (
          <span className="text-subtle">Point at the chart, or focus it and use the arrow keys, to read a day.</span>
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
        tabIndex={0}
        role="group"
        aria-label={`Fig. ${figNumber}, growth of $1 over validation and holdout. With this chart focused, the left and right arrow keys step through the stored points.`}
        className="relative mt-2 touch-pan-y rounded-sm select-none"
        style={{ height: totalH, cursor: "crosshair" }}
        onPointerDown={onPlotDown}
        onPointerMove={onPlotMove}
        onPointerUp={onPlotUp}
        onPointerCancel={endDrag}
        onLostPointerCapture={() => {
          if (drag.current?.kind === "brush") endDrag();
        }}
        onPointerLeave={(e) => {
          if (!drag.current && e.pointerType === "mouse") setHover(null);
        }}
        onDoubleClick={onPlotDoubleClick}
        onKeyDown={onPlotKey}
        onBlur={onPlotBlur}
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
              tickFormat={(v) => pct(Number(v), yDigits)}
              hideTicks
              stroke="var(--border-strong)"
              tickLabelProps={{ ...TICK_TEXT, dx: -8, dy: "0.32em", textAnchor: "end" }}
            />
            <Line from={{ x: M.l, y: M.t + MAIN_H }} to={{ x: M.l + plotW, y: M.t + MAIN_H }} stroke="var(--border-strong)" />

            <g clipPath="url(#sx-clip)">
              {/* window labels */}
              {X[NV - 1] >= z0 && (
                <Text x={valLabelX} y={M.t + 4} verticalAnchor="start" {...TICK_TEXT} className="fill-muted-foreground type-caption">
                  {valLabel}
                </Text>
              )}
              {SPLIT <= z1 && (
                <Text x={hoLabelX} y={M.t + 4} verticalAnchor="start" {...TICK_TEXT} className="fill-muted-foreground type-caption">
                  {hoLabel}
                </Text>
              )}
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
                  {accIdx.length > 1 && (
                    <LinePath<number>
                      data={accIdx}
                      x={(k) => xScale(AX[k])}
                      y={(k) => accScale(AV[k])}
                      stroke="var(--data-neutral)"
                      strokeWidth={1.5}
                    />
                  )}
                </>
              )}
              {splitInView && (
                <LineSubject
                  orientation="vertical"
                  x={splitX}
                  min={M.t}
                  max={plotBottom}
                  stroke="var(--annotation)"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
              )}
              {hk !== null && (
                <g>
                  <Line from={{ x: xScale(X[hk]), y: M.t }} to={{ x: xScale(X[hk]), y: plotBottom }} stroke="var(--border-strong)" />
                  {shown.map((s) => (
                    <Circle key={s} cx={xScale(X[hk])} cy={yScale(valAt(s, hk) - 1)} r={3.5} fill="var(--background)" stroke={SERIES[s].color} strokeWidth={2} />
                  ))}
                </g>
              )}
              {brush && (
                <Bar x={Math.min(...brush)} width={Math.abs(brush[1] - brush[0])} y={M.t} height={MAIN_H} fill="var(--foreground)" opacity={0.08} />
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
                {z1 < AX[0] && (
                  <Text x={M.l + 8} y={accTop + ACC_H * 0.25} verticalAnchor="middle" {...TICK_TEXT}>
                    Accuracy is for the holdout only
                  </Text>
                )}
              </>
            )}

            <AxisBottom
              scale={xScale}
              top={plotBottom}
              tickValues={xTicks.values}
              tickFormat={(t) => xTicks.label(Number(t))}
              hideAxisLine
              hideTicks
              tickLabelProps={{ ...TICK_TEXT, dy: "0.6em", textAnchor: "middle" }}
            />
          </svg>
        )}

        {/* Dividing line: the handle (the line itself is drawn in the SVG) */}
        {width > 0 && splitInView && (
          <div
            ref={splitHandleRef}
            role="slider"
            tabIndex={0}
            aria-label="Dividing line between judged on and came next"
            aria-orientation="horizontal"
            aria-valuemin={LO}
            aria-valuemax={HI}
            aria-valuenow={divNow}
            aria-valuetext={`${when(div)}${atStudy ? ", where the study drew it" : ""}`}
            onKeyDown={onSplitKey}
            onKeyUp={onSplitKeyUp}
            onPointerDown={(e) => {
              e.stopPropagation();
              drag.current = { kind: "split", x0: splitX, id: e.pointerId };
              frameRef.current?.setPointerCapture(e.pointerId);
            }}
            className="absolute top-0 -ml-3 flex w-6 cursor-ew-resize justify-center rounded-sm"
            style={{ left: splitX, height: plotBottom }}
          >
            <span aria-hidden className="absolute top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-annotation bg-raised" />
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-muted-foreground tabular" aria-live="polite">
          {zoomed ? `Showing ${when(z0)} to ${when(z1)}` : "Showing everything stored"}. Drag across the chart to zoom.
        </p>
        <Button
          variant="ghost"
          disabled={!zoomed}
          onClick={() => {
            // The button disables itself; hand focus to the plot it just reset first.
            frameRef.current?.focus();
            setZoom([LO, HI]);
          }}
        >
          Reset zoom
        </Button>
      </div>

      {/* The dividing line */}
      <section aria-labelledby="sx-split-h" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h4 id="sx-split-h" ref={splitHeadingRef} tabIndex={-1} className="type-h4">
            The dividing line
          </h4>
          <Button
            variant="ghost"
            disabled={atStudy}
            onClick={() => {
              flushSync(() => setDiv(SPLIT));
              // The button is now disabled: focus the line itself, or the heading if the line is zoomed out of view.
              (splitHandleRef.current ?? splitHeadingRef.current)?.focus();
              setAnnounce(`Dividing line at ${when(SPLIT)}, where the study drew it.`);
            }}
          >
            Put it back at Jan 2024
          </Button>
        </div>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          {(
            [
              ["Judged on", left, left ? when(left.from) : "", left ? when(lastBefore(left.to)) : ""],
              ["Came next", right, right ? when(right.from) : "", right ? when(right.to) : ""],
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
                    <dt>Gap</dt>
                    <dd className={cn("ml-auto", s.st - s.bh < 0 && "text-data-negative")}>{pts(s.st - s.bh)}</dd>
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
          Change one assumption
        </h4>
        <p className="mt-2 max-w-measure text-muted-foreground">
          This is a what-if on the stored curves. Nothing is re-fitted: the forecasts stay exactly as they were.<SentimentNoteRef n={8} />{" "}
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
            onValueCommit={([v]) => announceWhatIf({ bps: v })}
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
