"use client";

import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { CircleSubject } from "@visx/annotation";
import { localPoint } from "@visx/event";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { Line } from "@visx/shape";
import { Text } from "@visx/text";

import { cn } from "@/lib/utils";

/**
 * The one interactive layer on the Home paper (ledger-paper.tsx keeps everything else server-rendered). It sits on
 * the pencilled S&P 500 line's own box and uses the same mapping (year across the box, the line's low and high at
 * its bottom and top), so the crosshair lands on the drawn line at any width.
 * - Still at rest: it draws nothing until a pointer is over the line's box, a finger drags across it (touch-action
 *   pan-y, so a vertical swipe still scrolls the page) or the control has keyboard focus.
 * - Then a pencil hairline at that date, a small graphite ring on the line and a caption beside it: the month and
 *   what $1 had grown to ("Jun 2021, $1.52"), in `type-caption`, subtle ink with a background halo. No colour, no
 *   transitions (so nothing to turn off under reduced motion).
 * - Keyboard: a focusable slider. Arrow keys step a month, Page Up and Page Down a year, Home and End the ends.
 * - Built with visx: scales, `localPoint`, `Line`, `CircleSubject` and `Text`. The SVG is sized to its box in px
 *   (`useParentSize`), so text and strokes are never stretched.
 */

export type PencilRow = readonly [year: number, growth: number];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Month index (0 to 11) and year of a decimal, month-uniform year (see @/lib/sentiment). */
const monthOf = (year: number) => {
  const Y = Math.floor(year);
  return { m: Math.min(11, Math.floor((year - Y) * 12)), Y };
};
const money = (v: number) => "$" + v.toFixed(2);

export function LedgerPencil({
  rows,
  label,
  className,
  style,
}: {
  rows: readonly PencilRow[];
  /** Accessible name of the control ("S&P 500, growth of $1, 2019 to 2023"). */
  label: string;
  className?: string;
  style?: CSSProperties;
}) {
  const { parentRef, width: W, height: H } = useParentSize({ debounceTime: 50 });
  const [active, setActive] = useState<number | null>(null);

  const years = rows.map((r) => r[0]);
  const values = rows.map((r) => r[1]);
  const x = scaleLinear<number>({ domain: [years[0], years[years.length - 1]], range: [0, W] });
  const y = scaleLinear<number>({ domain: [Math.min(...values), Math.max(...values)], range: [H, 0] });

  // The last row of each month: the keyboard steps through these.
  const monthEnds: number[] = [];
  rows.forEach((r, i) => {
    const next = rows[i + 1];
    if (!next || monthOf(next[0]).m !== monthOf(r[0]).m) monthEnds.push(i);
  });

  const nearest = (px: number) => {
    const t = x.invert(px);
    let best = 0;
    for (let i = 1; i < rows.length; i++) if (Math.abs(rows[i][0] - t) < Math.abs(rows[best][0] - t)) best = i;
    return best;
  };

  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const p = localPoint(e);
    if (p && W > 0) setActive(nearest(p.x));
  };
  const onLeave = () => setActive(null);

  const stepTo = (k: number) => setActive(monthEnds[Math.max(0, Math.min(monthEnds.length - 1, k))]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const cur = active == null ? -1 : monthEnds.findIndex((i) => i >= active);
    const at = cur < 0 ? 0 : cur;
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
    stepTo(active == null && e.key.startsWith("Arrow") ? 0 : keys[e.key]);
  };

  const row = active == null ? null : rows[active];
  const when = row ? monthOf(row[0]) : null;
  const text = row && when ? `${MONTHS[when.m]} ${when.Y}, ${money(row[1])}` : "";
  const px = row ? x(row[0]) : 0;
  const py = row ? y(row[1]) : 0;
  // The caption runs right of the hairline; past 60% of the width it runs left. It sits just above the line over
  // its own width (about 110px), so the line never passes under the text; where that would leave the box's top, it
  // sits just below the line instead. The hairline ties it to the ring.
  const flip = px > W * 0.6;
  const span = rows
    .filter((r) => {
      const d = x(r[0]) - px;
      return flip ? d <= 0 && d >= -118 : d >= 0 && d <= 118;
    })
    .map((r) => y(r[1]));
  const top = Math.min(py, ...span);
  const bottom = Math.max(py, ...span);
  const capY = top - 8 >= 14 ? top - 8 : bottom + 20;

  return (
    <div
      ref={parentRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={monthEnds.length - 1}
      aria-valuenow={active == null ? 0 : Math.max(0, monthEnds.findIndex((i) => i >= active))}
      aria-valuetext={
        row && when
          ? `${LONG_MONTHS[when.m]} ${when.Y}: $1 had grown to ${money(row[1])}`
          : `${label}. Use the arrow keys to read it month by month.`
      }
      className={cn("pointer-events-auto touch-pan-y select-none", className)}
      style={style}
      onPointerEnter={onPointer}
      onPointerDown={onPointer}
      onPointerMove={onPointer}
      onPointerLeave={onLeave}
      onPointerCancel={onLeave}
      onPointerUp={(e) => {
        if (e.pointerType === "touch") onLeave();
      }}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible") && active == null) stepTo(0);
      }}
      onBlur={onLeave}
    >
      {row && W > 0 && H > 0 && (
        <svg aria-hidden="true" width={W} height={H} className="pointer-events-none absolute inset-0 overflow-visible">
          <Line
            from={{ x: px, y: -12 }}
            to={{ x: px, y: H + 12 }}
            stroke="var(--muted-foreground)"
            strokeOpacity={0.35}
            strokeWidth={1}
            shapeRendering="crispEdges"
          />
          <CircleSubject x={px} y={py} radius={3.5} stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <Text
            x={flip ? px - 8 : px + 8}
            y={capY}
            textAnchor={flip ? "end" : "start"}
            verticalAnchor="end"
            className="type-caption tabular"
            fill="var(--text-subtle)"
            stroke="var(--background)"
            strokeWidth={6}
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {text}
          </Text>
        </svg>
      )}
    </div>
  );
}
