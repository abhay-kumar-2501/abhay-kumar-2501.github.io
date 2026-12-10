"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { scaleLinear } from "@visx/scale";
import { Area, Circle, Line, LinePath } from "@visx/shape";
import { curveMonotoneX } from "@visx/vendor/d3-shape";
import { clamp } from "es-toolkit";
import { useEventListener } from "usehooks-ts";

import { ExternalLink } from "@/components/content/links";
import { formatPercent, formatPoints } from "@/lib/sentiment-format";
import { MATURITIES, YIELDS, indexOfYear, monthName, spreadOf } from "@/lib/treasury";
import { cn } from "@/lib/utils";

/**
 * The Home hero's plate: fifty years of the U.S. Treasury yield curve, drawn like a line engraving.
 *
 * - Six lines, one per maturity (1, 2, 3, 5, 7 and 10 years), run from June 1976 to November 2026. Where the curve
 *   is steep they fan apart; where it is flat they close up, the way an engraver's parallel lines model a form.
 *   Weights are a hierarchy: the 10-year is the strong line, the 1-year the second, the four between are hairlines.
 * - The band between the 1-year and the 10-year is hatched at an even pitch (a hairline every third month from
 *   1024px, every fourth from 640px, every eighth on a phone, about 4 to 6px apart at any width). While the 10-year
 *   yield is below the 1-year (a negative spread) the band is hatched every month in red instead: the inversions.
 *   Under the curve a faint wash of ink fades to the baseline.
 * - Everything is visx on one 1210 x 440 box in whole units, stretched to the plate (non-scaling strokes), so it is
 *   in the server HTML, nothing is measured and nothing shifts. Text is HTML placed in percent, never stretched.
 * - At rest the plate carries no figures but its scale. Reading: move a mouse across it, drag a finger, or focus it
 *   and use the arrow keys (Page Up/Down a year, Home/End, Escape). A rule marks the month and, in the sky (its top
 *   16px above the plate; the axis runs to 22% so the 1981 peak stays clear of it), that month's name, its yield
 *   curve and both ends: from 640px beside the rule, on the side with more room; on a phone, where it is wider than
 *   half the plate, it slides along with the rule (its left edge at the same fraction of the spare width), over a
 *   paper ground so the rule passes behind it. A finger that starts a page scroll leaves no reading; a press outside
 *   clears it. The plate is a slider to assistive technology; its value text carries the month, both ends of the
 *   curve and the spread. No animation, nothing stored.
 * - Every colour is a token, so the plate flips with the theme and prints.
 */

const N = YIELDS.length;
const LAST = N - 1;
const J = MATURITIES.length;
/**
 * Top of the yield axis, percent. The highest monthly value is 16.72 (the 1-year, August 1981); the rest is sky, tall
 * enough that the reading (its bottom 58px below the plate's top) never touches a line, even on the 300px plate.
 */
const Y_MAX = 22;
/** The drawing box: 2 units a month across, 20 units a percentage point up. Whole numbers keep the paths short. */
const VW = LAST * 2;
const VH = Y_MAX * 20;

const X = scaleLinear<number>({ domain: [0, LAST], range: [0, VW] });
const Y = scaleLinear<number>({ domain: [0, Y_MAX], range: [VH, 0] });
const px = (i: number) => Math.round(X(i));
const py = (v: number) => Math.round(Y(v));
const leftOf = (i: number) => `${((i / LAST) * 100).toFixed(3)}%`;
const topOf = (v: number) => `${(Y(v) / VH) * 100}%`;

const INDEX = Array.from({ length: N }, (_, i) => i);
const inverted = (i: number) => spreadOf(YIELDS[i]) < 0;

/** Hairlines between the short and the long end, as a single path with gaps (`defined`). */
type Tick = { x: number; y: number; gap?: boolean };
function hatch(pick: (i: number) => boolean): Tick[] {
  const out: Tick[] = [];
  for (const i of INDEX) {
    if (!pick(i)) continue;
    const row = YIELDS[i];
    out.push({ x: px(i), y: py(row[0]) }, { x: px(i), y: py(row[J - 1]) }, { x: px(i), y: 0, gap: true });
  }
  return out;
}
/** Hatch pitch per width, in months. */
const HATCH = [
  { every: 8, show: "sm:hidden" },
  { every: 4, show: "hidden sm:block lg:hidden" },
  { every: 3, show: "hidden lg:block" },
] as const;

const Y_TICKS = [5, 10, 15];
const DECADES = [1980, 1990, 2000, 2010, 2020];

/** A yield in percent: 4.52 -> "4.52%". */
const percent = (v: number) => formatPercent(v / 100, 2, { plus: false });

/* The plate's lines, computed once: they never change. */
const LINES = MATURITIES.map((_, j) => INDEX.map((k) => ({ x: px(k), y: py(YIELDS[k][j]) })));
const FLOOR = INDEX.map((k) => ({ x: px(k), y: py(Math.min(...YIELDS[k])) }));
const HATCHES = HATCH.map((h) => ({ ...h, data: hatch((k) => k % h.every === 0 && !inverted(k)) }));
const RED = hatch(inverted);

/* ------------------------------------------------------------------ one month's curve */

const CW = 176;
const CH = 40;
const cx = scaleLinear<number>({ domain: [MATURITIES[0], MATURITIES[J - 1]], range: [4, CW - 4] });

function Curve({ row }: { row: readonly number[] }) {
  const lo = Math.min(...row);
  const hi = Math.max(...row);
  // A window of at least 3.5 points, centred on the curve, so a flat curve looks flat and a steep one steep.
  const half = Math.max(1.75, ((hi - lo) / 2) * 1.2);
  const mid = (lo + hi) / 2;
  const cy = scaleLinear<number>({ domain: [mid - half, mid + half], range: [CH - 5, 5] });
  const pts = row.map((v, j) => ({ x: cx(MATURITIES[j]), y: cy(v) }));
  return (
    <svg width={CW} height={CH} aria-hidden className="block overflow-visible">
      <LinePath data={pts} x={(p) => p.x} y={(p) => p.y} curve={curveMonotoneX} stroke="var(--foreground)" strokeWidth={1.5} fill="none" />
      {pts.map((p, j) => (
        <Circle key={j} cx={p.x} cy={p.y} r={2.25} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.25} />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ the plate */

export function YieldPlate({ className }: { className?: string }) {
  const washId = useId();
  /** The month being read; null at rest. */
  const [picked, setPicked] = useState<number | null>(null);
  const plate = useRef<HTMLDivElement>(null);
  // A finger's reading stays after it lifts (a drag does not focus the plate, so blur cannot clear it): a press
  // anywhere else on the page does.
  useEventListener("pointerdown", (e) => {
    if (picked !== null && !plate.current?.contains(e.target as Node)) setPicked(null);
  });
  const i = picked ?? LAST;
  const row = YIELDS[i];
  const spread = spreadOf(row);
  const short = row[0];
  const long = row[J - 1];

  const at = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return clamp(Math.round(((e.clientX - box.left) / box.width) * LAST), 0, LAST);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -12, PageUp: 12 };
    let next: number | null | undefined;
    if (e.key in step) next = clamp(i + step[e.key], 0, LAST);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = LAST;
    else if (e.key === "Escape" && picked !== null) next = null;
    if (next === undefined) return;
    e.preventDefault();
    setPicked(next);
  };

  const valueText = `${monthName(i)}: 1-year ${percent(short)}, 10-year ${percent(long)}, ${
    spread < 0 ? "inverted, " : ""
  }10-year minus 1-year ${formatPoints(spread / 100, 2)}`;
  /** From 640px the reading stands right of the rule, or left of it in the plate's right half. */
  const flip = i > LAST / 2;
  const stroke = { vectorEffect: "non-scaling-stroke", fill: "none" } as const;

  return (
    <figure className={className} aria-label="Fifty years of the U.S. Treasury yield curve">
      <div
        ref={plate}
        role="slider"
        tabIndex={0}
        aria-label="Month shown on the yield curve"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={LAST}
        aria-valuenow={i}
        aria-valuetext={valueText}
        onKeyDown={onKey}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) setPicked((p) => p ?? LAST);
        }}
        onBlur={() => setPicked(null)}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" || e.buttons > 0) setPicked(at(e));
        }}
        onPointerDown={(e) => setPicked(at(e))}
        onPointerCancel={() => setPicked(null)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setPicked(null);
        }}
        className="relative h-[300px] cursor-crosshair touch-pan-y lg:h-[330px]"
      >
        {/* Scale rules fade out to the right. */}
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          preserveAspectRatio="none"
          aria-hidden
          className="absolute inset-0 size-full"
          style={{ maskImage: "linear-gradient(to right, #000 30%, transparent 55%)" }}
        >
          {Y_TICKS.map((t) => (
            <Line key={t} from={{ x: 0, y: Y(t) }} to={{ x: VW, y: Y(t) }} stroke="var(--grid)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
        </svg>

        <svg viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id={washId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--foreground)" stopOpacity={0.09} />
              <stop offset="1" stopColor="var(--foreground)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area data={FLOOR} x={(p) => p.x} y0={VH} y1={(p) => p.y} fill={`url(#${washId})`} />
          {HATCHES.map((h) => (
            <LinePath
              key={h.every}
              data={h.data}
              x={(p) => p.x}
              y={(p) => p.y}
              defined={(p) => !p.gap}
              className={h.show}
              stroke="var(--foreground)"
              strokeOpacity={0.8}
              strokeWidth={0.6}
              {...stroke}
            />
          ))}
          <LinePath data={RED} x={(p) => p.x} y={(p) => p.y} defined={(p) => !p.gap} stroke="var(--data-negative)" strokeWidth={1} {...stroke} />
          {LINES.map((data, j) => {
            const long10 = j === J - 1;
            const edge = j === 0 || long10;
            return (
              <LinePath
                key={j}
                data={data}
                x={(p) => p.x}
                y={(p) => p.y}
                stroke="var(--foreground)"
                strokeOpacity={edge ? 1 : 0.6}
                strokeWidth={long10 ? 1.5 : edge ? 1 : 0.5}
                strokeLinejoin="round"
                {...stroke}
              />
            );
          })}
          <Line from={{ x: 0, y: VH }} to={{ x: VW, y: VH }} stroke="var(--border-strong)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {/* The month being read: a rule, heavier across the curve itself. */}
          <g className={cn(picked === null && "hidden")}>
            <Line from={{ x: X(i), y: 0 }} to={{ x: X(i), y: VH }} stroke="var(--foreground)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <Line
              from={{ x: X(i), y: Y(Math.max(...row)) }}
              to={{ x: X(i), y: Y(Math.min(...row)) }}
              stroke={spread < 0 ? "var(--data-negative)" : "var(--foreground)"}
              strokeWidth={3}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>

        {/* Two scale labels where the lines never run. A phone keeps only 5%: there the 1980 and 1981 peaks stand a
            few pixels right of the plate's edge and would touch a 15% label. */}
        <span aria-hidden className="absolute left-0 hidden -translate-y-full pb-1 type-caption leading-none text-subtle tabular sm:block" style={{ top: topOf(15) }}>
          15%
        </span>
        <span aria-hidden className="absolute left-0 pt-1 type-caption leading-none text-subtle tabular" style={{ top: topOf(5) }}>
          5%
        </span>

        {/* The reading, beside the rule in the sky. Present only while a month is being read. */}
        <div
          className={cn(
            "pointer-events-none absolute -top-4 max-sm:translate-x-[calc(var(--f)*-100%)] max-sm:bg-background max-sm:pb-2",
            flip ? "sm:-translate-x-full sm:pr-3" : "sm:pl-3",
            picked === null && "invisible",
          )}
          style={{ left: leftOf(i), "--f": i / LAST } as CSSProperties}
        >
          <p className="type-small leading-5 font-semibold whitespace-nowrap tabular">{monthName(i)}</p>
          <Curve row={row} />
          <p className="flex justify-between gap-3 type-caption leading-none whitespace-nowrap text-muted-foreground tabular">
            <span>1-year {percent(short)}</span>
            <span className={cn(spread < 0 && "text-data-negative")}>10-year {percent(long)}</span>
          </p>
        </div>
      </div>

      {/* Decade marks under the baseline. */}
      <div aria-hidden className="relative h-6">
        {DECADES.map((y) => (
          <span key={y} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: leftOf(indexOfYear(y)) }}>
            <span className="h-1.5 w-px bg-strong" />
            <span className="mt-1 type-caption leading-none text-subtle tabular">{y}</span>
          </span>
        ))}
      </div>

      <figcaption className="mt-2 flex flex-col gap-x-6 gap-y-1 type-caption text-subtle lg:flex-row lg:justify-between">
        <span>
          U.S. Treasury yields at 1 to 10 years since June 1976, in red where the 10-year was below the 1-year. Move
          across it to read a month.
        </span>
        <span className="shrink-0">
          Source:{" "}
          <ExternalLink href="https://www.federalreserve.gov/releases/h15/" tone="quiet">
            Federal Reserve, H.15
          </ExternalLink>
        </span>
      </figcaption>
    </figure>
  );
}
