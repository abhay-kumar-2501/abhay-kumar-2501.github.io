"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { CircleSubject, Connector } from "@visx/annotation";
import { localPoint } from "@visx/event";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { Bar, Line, LinePath } from "@visx/shape";
import { Text } from "@visx/text";

import { formatRange } from "@/lib/format";
import { formatSigned } from "@/lib/sentiment-format";
import { cn } from "@/lib/utils";

/**
 * The pencil layer on the Home paper (ledger-paper.tsx keeps the sheet and the line server-rendered). It sits on
 * the pencilled S&P 500 line's own box and uses the same mapping (year across the box, the line's low and high at
 * its bottom and top), so every mark lands on the drawn line at any width. A client component, but everything it
 * shows at rest is in the server HTML: only the read-outs wait for the box to be measured.
 *
 * - At rest: three pencilled notes, all computed from the rows (never typed): the 2020 low, the 2022 low and the
 *   end point ("Mar 2020 low, $0.82"). Each is a graphite ring on the line, an elbow leader and a caption whose
 *   baseline sits on a body rule (below the lows, above the end). One copy per band height (phone, 640px,
 *   1024px), x in percent through a nested SVG, so the text is never stretched. Phones get the end note only.
 *   Under the line's start, one hint: "Hover to read it, drag to measure a stretch" ("Tap to read it, drag to
 *   measure" on a touch screen from 640px, "Tap to read it" on a phone).
 * - Read a month: hover, tap or focus. A hairline at that date, a ring on the line and a two-line caption in ink:
 *   "Jun 2021, $1.52", then the change since the study's start ("+52% since Mar 2019", `formatSigned`, red only
 *   when negative). The notes and the hint step aside while anything is read.
 * - Measure a stretch: press and drag sideways (more than 8px; from 640px only, so a phone's scroll is never
 *   fought; `touch-action: pan-y`). A `Bar` band in the neutral `--accent` wash, the line inside it re-drawn in ink
 *   and one caption over it: "Feb to Mar 2020, −34%" (end over start, red only when negative). Releasing keeps
 *   it; the next press, Escape or focus leaving clears it. A press without a drag reads that month.
 * - Keyboard: a focusable slider. Arrows step a month, Page Up and Page Down a year, Home and End the ends; with
 *   Shift they stretch a range from the current month instead. Escape clears. `aria-valuetext` reads the month or
 *   the range sentence.
 * - Nothing animates and nothing has a transition, so there is nothing for reduced motion to turn off. Colours are
 *   tokens (fill and stroke classes); the only colour is `--data-negative`, on a negative figure.
 * - Built with visx: scales, `localPoint`, `Bar`, `Line`, `LinePath`, `Connector`, `CircleSubject` and `Text`.
 */

export type PencilRow = readonly [year: number, growth: number];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const PITCH = 28;
/** Horizontal travel before a press becomes a range. */
const DRAG_START = 8;

/** Month index (0 to 11) and year of a decimal, month-uniform year (see @/lib/sentiment). */
const monthOf = (year: number) => {
  const Y = Math.floor(year);
  return { m: Math.min(11, Math.floor((year - Y) * 12)), Y };
};
const monthLabel = (year: number, long = false) => {
  const { m, Y } = monthOf(year);
  return `${(long ? LONG_MONTHS : MONTHS)[m]} ${Y}`;
};
const money = (v: number) => "$" + v.toFixed(2);
/** A change as a whole signed percentage with the real minus sign: 0.52 -> "+52%", -0.34 -> "−34%". */
const pct = (fraction: number) => `${formatSigned(fraction * 100, 0, { plus: true })}%`;
const isNegative = (fraction: number) => Math.round(fraction * 100) < 0;

/** The line box's height per band (the SVG's h-[84px] sm:h-[112px] lg:h-[168px] in ledger-paper.tsx). */
const BANDS = [
  { h: PITCH * 3, className: "sm:hidden", phone: true },
  { h: PITCH * 4, className: "hidden sm:block lg:hidden", phone: false },
  { h: PITCH * 6, className: "hidden lg:block", phone: false },
] as const;

type Mark = { row: PencilRow; text: string; side: "below" | "above"; phone: boolean };

/** The three notes, from the rows: the lowest month of 2020, the lowest of 2022 and the last row. */
function marksOf(rows: readonly PencilRow[]): Mark[] {
  const lowIn = (Y: number) =>
    rows.filter((r) => Math.floor(r[0]) === Y).reduce((a, b) => (b[1] < a[1] ? b : a));
  const low20 = lowIn(2020);
  const low22 = lowIn(2022);
  const end = rows[rows.length - 1];
  return [
    { row: low20, text: `${monthLabel(low20[0])} low, ${money(low20[1])}`, side: "below", phone: false },
    { row: low22, text: `${monthLabel(low22[0])} low, ${money(low22[1])}`, side: "below", phone: false },
    { row: end, text: `${monthLabel(end[0])}, ${money(end[1])}`, side: "above", phone: true },
  ];
}

/** Shared caption styling: type-caption with a background halo, so rules and the line pass behind it. */
const halo = {
  stroke: "var(--background)",
  strokeWidth: 6,
  strokeLinejoin: "round",
  paintOrder: "stroke",
} as const;

export function LedgerPencil({
  rows,
  label,
  since,
  className,
  style,
}: {
  rows: readonly PencilRow[];
  /** Accessible name of the control ("S&P 500, growth of $1, 2019 to 2023"). */
  label: string;
  /** The month the growth of $1 starts from ("Mar 2019"): the study's first day. */
  since: string;
  className?: string;
  style?: CSSProperties;
}) {
  const { parentRef, width: W, height: H } = useParentSize({ debounceTime: 50 });
  /** The row being read (hover, tap, keyboard), or null. */
  const [active, setActive] = useState<number | null>(null);
  /** A measured stretch: the row it was started from and the row it reaches (either order). */
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const press = useRef<{ x: number; type: string; dragging: boolean } | null>(null);

  const years = rows.map((r) => r[0]);
  const values = rows.map((r) => r[1]);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = scaleLinear<number>({ domain: [years[0], years[years.length - 1]], range: [0, W] });
  const y = scaleLinear<number>({ domain: [lo, hi], range: [H, 0] });
  const frac = (year: number) => (year - years[0]) / (years[years.length - 1] - years[0]);
  const marks = marksOf(rows);

  // The last row of each month: the keyboard steps through these.
  const monthEnds: number[] = [];
  rows.forEach((r, i) => {
    const next = rows[i + 1];
    if (!next || monthOf(next[0]).m !== monthOf(r[0]).m) monthEnds.push(i);
  });
  const monthIndex = (row: number) => Math.max(0, monthEnds.findIndex((i) => i >= row));

  const nearest = (px: number) => {
    const t = x.invert(Math.max(0, Math.min(W, px)));
    let best = 0;
    for (let i = 1; i < rows.length; i++) if (Math.abs(rows[i][0] - t) < Math.abs(rows[best][0] - t)) best = i;
    return best;
  };

  /* ------------------------------------------------------------ pointer */

  const pointX = (e: PointerEvent<HTMLDivElement>) => localPoint(e.currentTarget, e)?.x ?? null;

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || W <= 0) return;
    const px = pointX(e);
    if (px == null) return;
    press.current = { x: px, type: e.pointerType, dragging: false };
    if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId);
    setRange(null);
    setActive(nearest(px));
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const px = pointX(e);
    if (px == null || W <= 0) return;
    const p = press.current;
    // A range needs a sideways drag, and the room for one: never on a phone, where a finger is scrolling.
    if (p && (p.dragging || Math.abs(px - p.x) > DRAG_START) && window.matchMedia("(min-width: 640px)").matches) {
      p.dragging = true;
      setActive(null);
      setRange({ from: nearest(p.x), to: nearest(px) });
      return;
    }
    // Hovering while a range is held leaves the range alone.
    if (!range) setActive(nearest(px));
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    press.current = null;
    if (!p || p.dragging) return;
    const px = pointX(e);
    if (px != null) setActive(nearest(px));
  };

  const onPointerLeave = (e: PointerEvent<HTMLDivElement>) => {
    // A mouse leaving clears the read-out (a held range stays); a tap's read-out stays until focus leaves.
    if (e.pointerType === "mouse" && !press.current) setActive(null);
  };

  const onPointerCancel = () => {
    // The browser took the gesture (a vertical scroll): drop whatever the press started.
    press.current = null;
    setActive(null);
    setRange(null);
  };

  /* ----------------------------------------------------------- keyboard */

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      if (range) setRange(null);
      else if (active != null) setActive(null);
      else return;
      e.preventDefault();
      return;
    }
    const cursor = range ? range.to : active;
    const at = cursor == null ? -1 : monthIndex(cursor);
    const keys: Record<string, number> = {
      ArrowRight: at + 1,
      ArrowUp: at + 1,
      ArrowLeft: at - 1,
      ArrowDown: at - 1,
      PageUp: at + 12,
      PageDown: at - 12,
      Home: 0,
      End: monthEnds.length - 1,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const k = cursor == null && e.key.startsWith("Arrow") ? 0 : keys[e.key];
    const target = monthEnds[Math.max(0, Math.min(monthEnds.length - 1, k))];
    if (e.shiftKey) {
      // Shift stretches a range from the month being read (or the first month).
      const from = range ? range.from : (active ?? monthEnds[0]);
      setRange({ from, to: target });
      setActive(null);
    } else {
      setRange(null);
      setActive(target);
    }
  };

  /* ------------------------------------------------------------ reading */

  const reading = active != null || range != null;
  const row = active == null ? null : rows[active];
  const change = row ? row[1] - 1 : 0;

  const span = range ? [Math.min(range.from, range.to), Math.max(range.from, range.to)] : null;
  const spanRows = span ? rows.slice(span[0], span[1] + 1) : [];
  const spanChange = span ? rows[span[1]][1] / rows[span[0]][1] - 1 : 0;
  const spanWhen = span ? formatRange(monthLabel(rows[span[0]][0]), monthLabel(rows[span[1]][0])) : "";
  const spanWhenLong = span
    ? formatRange(monthLabel(rows[span[0]][0], true), monthLabel(rows[span[1]][0], true))
    : "";

  const valueText = span
    ? `${spanWhenLong}, ${pct(spanChange)}`
    : row
      ? `${monthLabel(row[0], true)}: $1 had grown to ${money(row[1])}, ${pct(change)} since ${since}`
      : `${label}. Use the arrow keys to read it month by month, with Shift to measure a stretch.`;

  // The point caption runs right of the hairline; past 60% of the width it runs left. Its two lines sit just above
  // the line over their own width (about 150px), or just below it where that would climb too far over the box.
  const px = row ? x(row[0]) : 0;
  const py = row ? y(row[1]) : 0;
  const flip = px > W * 0.6;
  const near = row
    ? rows
        .filter((r) => {
          const d = x(r[0]) - px;
          return flip ? d <= 0 && d >= -156 : d >= 0 && d <= 156;
        })
        .map((r) => y(r[1]))
    : [];
  const top = Math.min(py, ...near);
  const bottom = Math.max(py, ...near);
  const above = top - 8 - 17 - 11 >= -20;
  const line1 = above ? top - 8 - 17 : bottom + 20;

  // The range caption: centred over the band, kept inside the box (its width estimated at 7.5px a character).
  const bandX0 = span ? x(rows[span[0]][0]) : 0;
  const bandX1 = span ? x(rows[span[1]][0]) : 0;
  const capText = span ? `${spanWhen}, ${pct(spanChange)}` : "";
  const capHalf = (capText.length * 7.5) / 2;
  const capX = Math.max(capHalf, Math.min(W - capHalf, (bandX0 + bandX1) / 2));

  return (
    <div
      ref={parentRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={monthEnds.length - 1}
      aria-valuenow={monthIndex(range ? range.to : (active ?? 0))}
      aria-valuetext={valueText}
      className={cn("group pointer-events-auto cursor-crosshair touch-pan-y select-none", className)}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible") && !reading) setActive(monthEnds[0]);
      }}
      onBlur={() => {
        press.current = null;
        setActive(null);
        setRange(null);
      }}
    >
      {/* At rest: the pencilled notes, one copy per band height (in the server HTML; x in percent). */}
      {BANDS.map((band) => (
        <svg
          key={band.h}
          aria-hidden="true"
          className={cn("pointer-events-none absolute inset-0 size-full overflow-visible", band.className, reading && "invisible")}
        >
          {marks
            .filter((m) => !band.phone || m.phone)
            .map((m) => {
              const my = ((hi - m.row[1]) / (hi - lo)) * band.h;
              // The caption's baseline: the first body rule at least 14px below the point, or the last one 14px above.
              const rule = m.side === "below" ? Math.ceil((my + 14) / PITCH) * PITCH : Math.floor((my - 14) / PITCH) * PITCH;
              const below = m.side === "below";
              const dx = below ? 8 : -8;
              const end = below ? rule - 14 : rule + 6;
              return (
                <svg key={m.text} x={`${frac(m.row[0]) * 100}%`} y={0} overflow="visible">
                  <Connector
                    type="elbow"
                    x={0}
                    y={below ? my + 4 : my - 4}
                    dx={dx}
                    dy={end - (below ? my + 4 : my - 4)}
                    className="stroke-muted-foreground"
                    pathProps={{ strokeOpacity: 0.55 }}
                  />
                  <CircleSubject x={0} y={my} radius={3} className="fill-none stroke-muted-foreground" strokeWidth={1.25} />
                  <Text
                    x={dx}
                    y={rule}
                    textAnchor={below ? "start" : "end"}
                    verticalAnchor="end"
                    className="type-caption tabular fill-subtle"
                    {...halo}
                  >
                    {m.text}
                  </Text>
                </svg>
              );
            })}
        </svg>
      ))}

      {/* The one hint, on the line box's top rule under the pencil note (its baseline on the rule). It steps aside
          while the focus ring is drawn on that rule. */}
      <p
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-0 top-0 -translate-y-[calc(100%-3px)] type-caption leading-none text-subtle group-focus-visible:invisible",
          reading && "invisible",
        )}
      >
        <span className="hidden sm:pointer-fine:inline">Hover to read it, drag to measure a stretch</span>
        <span className="hidden sm:pointer-coarse:inline">Tap to read it, drag to measure</span>
        <span className="pointer-fine:hidden sm:hidden">Tap to read it</span>
        <span className="hidden pointer-fine:inline sm:pointer-fine:hidden">Hover to read it</span>
      </p>

      {reading && W > 0 && H > 0 && (
        <svg aria-hidden="true" width={W} height={H} className="pointer-events-none absolute inset-0 overflow-visible">
          {span && (
            <>
              <Bar x={bandX0} y={0} width={Math.max(1, bandX1 - bandX0)} height={H} className="fill-accent" />
              <LinePath
                data={spanRows}
                x={(r) => x(r[0])}
                y={(r) => y(r[1])}
                className="stroke-foreground"
                strokeWidth={1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
              />
              <text x={capX} y={-10} textAnchor="middle" className="type-caption tabular fill-foreground" {...halo}>
                {spanWhen},{" "}
                <tspan className={isNegative(spanChange) ? "fill-data-negative" : undefined}>{pct(spanChange)}</tspan>
              </text>
            </>
          )}
          {row && (
            <>
              <Line
                from={{ x: px, y: -12 }}
                to={{ x: px, y: H + 12 }}
                className="stroke-muted-foreground"
                strokeOpacity={0.4}
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <CircleSubject x={px} y={py} radius={3.5} className="fill-none stroke-foreground" strokeWidth={1.25} />
              <text
                x={flip ? px - 8 : px + 8}
                y={line1}
                textAnchor={flip ? "end" : "start"}
                className="type-caption tabular fill-foreground"
                {...halo}
              >
                <tspan>
                  {monthLabel(row[0])}, {money(row[1])}
                </tspan>
                <tspan x={flip ? px - 8 : px + 8} dy={17}>
                  <tspan className={isNegative(change) ? "fill-data-negative" : undefined}>{pct(change)}</tspan>
                  <tspan className="fill-muted-foreground"> since {since}</tspan>
                </tspan>
              </text>
            </>
          )}
        </svg>
      )}
    </div>
  );
}
