import { cn } from "@/lib/utils";

/**
 * StaticLineChart: a small, dependency-free SVG line chart for figures that must be still and exact (no draw
 * loop, rendered on the server, readable without JavaScript). Built only as far as the flagship charts need:
 * lines, a dashed reference line, faint horizontal gridlines and direct end labels.
 *
 * Responsive without measuring: the plot is an SVG with a fixed viewBox stretched to the box
 * (preserveAspectRatio="none") and non-scaling strokes, so lines stay crisp at any width; text is HTML placed
 * in percentages, so it never stretches. Colours are CSS variables, so both themes work with no JS.
 *
 * <StaticLineChart height={120} ariaLabel="…" x={times}
 *   series={[{ id: "st", color: "var(--series-2)", values, endLabel: "−12.95%" }]} />
 */

export type StaticSeries = {
  id: string;
  /** Any CSS colour, normally a token: "var(--series-2)". */
  color: string;
  values: readonly number[];
  /** Stroke width in px (plan: primary 2, secondary 1.5). */
  width?: number;
  /** Text at the line's right end, e.g. "+47.09%". */
  endLabel?: string;
  /** Colour of the end label (default: the series colour). */
  endLabelColor?: string;
};

export type StaticLineChartProps = {
  /** Shared x values (any increasing numbers, e.g. timestamps), one per value. */
  x: readonly number[];
  series: StaticSeries[];
  height: number;
  ariaLabel: string;
  /** Visually hidden long description. */
  description?: React.ReactNode;
  /** A dashed reference line at this y value (plan: 1px, dashed 4 4, --annotation). */
  reference?: number;
  /** Number of faint horizontal gridlines inside the plot (default 0). */
  gridLines?: number;
  /** Width reserved on the right for end labels, in px (default 64). */
  labelGutter?: number;
  /** Vertical padding inside the plot as a fraction of its height (default 0.08). */
  pad?: number;
  className?: string;
};

const VB_W = 1000;

export function StaticLineChart({
  x,
  series,
  height,
  ariaLabel,
  description,
  reference,
  gridLines = 0,
  labelGutter = 64,
  pad = 0.08,
  className,
}: StaticLineChartProps) {
  const x0 = x[0];
  const x1 = x[x.length - 1];
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of series)
    for (const v of s.values) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  if (reference !== undefined) {
    lo = Math.min(lo, reference);
    hi = Math.max(hi, reference);
  }
  const span = hi - lo || 1;
  const yMin = lo - span * pad;
  const yMax = hi + span * pad;
  const X = (v: number) => ((v - x0) / (x1 - x0 || 1)) * VB_W;
  const Yf = (v: number) => (1 - (v - yMin) / (yMax - yMin)); // 0..1 from the top
  const Y = (v: number) => Yf(v) * height;

  const paths = series.map((s) => {
    let d = "";
    s.values.forEach((v, i) => {
      d += `${i === 0 ? "M" : "L"}${X(x[i]).toFixed(1)} ${Y(v).toFixed(2)}`;
    });
    return d;
  });

  // End labels: start at their line's last value, then push apart so two labels never overlap (16px rows).
  const ROW = 16;
  const labels = series
    .map((s, i) => ({ s, i, y: Y(s.values[s.values.length - 1]) }))
    .filter((l) => l.s.endLabel)
    .sort((a, b) => a.y - b.y);
  for (let k = 1; k < labels.length; k++) {
    if (labels[k].y - labels[k - 1].y < ROW) labels[k].y = labels[k - 1].y + ROW;
  }
  const overflow = labels.length ? labels[labels.length - 1].y - (height - ROW / 2) : 0;
  if (overflow > 0) labels.forEach((l) => (l.y -= overflow));
  for (const l of labels) l.y = Math.max(ROW / 2, l.y);

  return (
    <div className={cn("relative", className)} style={{ height }}>
      <div role="img" aria-label={ariaLabel} className="absolute inset-y-0 left-0" style={{ right: labelGutter }}>
        <svg
          viewBox={`0 0 ${VB_W} ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          aria-hidden
        >
          {Array.from({ length: gridLines }, (_, i) => {
            const y = ((i + 1) / (gridLines + 1)) * height;
            return (
              <line key={i} x1={0} x2={VB_W} y1={y} y2={y} stroke="var(--grid)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            );
          })}
          {reference !== undefined ? (
            <line
              x1={0}
              x2={VB_W}
              y1={Y(reference)}
              y2={Y(reference)}
              stroke="var(--annotation)"
              strokeWidth={1}
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          {series.map((s, i) => (
            <path
              key={s.id}
              d={paths[i]}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 1.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {/* End dots, in HTML so they stay round at any aspect ratio. */}
        {series.map((s) => (
          <span
            key={s.id}
            aria-hidden
            className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: "100%", top: `${Yf(s.values[s.values.length - 1]) * 100}%`, background: s.color }}
          />
        ))}
      </div>
      {labels.map((l) => (
        <span
          key={l.s.id}
          aria-hidden
          className="absolute -translate-y-1/2 pl-2 type-caption font-semibold whitespace-nowrap tabular-nums"
          style={{ right: 0, width: labelGutter, top: l.y, color: l.s.endLabelColor ?? l.s.color }}
        >
          {l.s.endLabel}
        </span>
      ))}
      {description ? <div className="sr-only">{description}</div> : null}
    </div>
  );
}
