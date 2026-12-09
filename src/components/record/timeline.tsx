import { AxisTop } from "@visx/axis";
import { scaleUtc } from "@visx/scale";
import { Bar, Line } from "@visx/shape";

import { FigureFrame } from "@/components/content/figure-frame";
import { cn } from "@/lib/utils";

import { ENTRIES, type Entry } from "./data";

/**
 * Lanes chart of the real dates, drawn with visx (a UTC time scale, Bar for spans, Line for single events, the
 * year gridlines and the "now" marker, AxisTop for the year and quarter ticks). Server-rendered from the entries'
 * from/to months; "now" is the build date (no client clock).
 * - The scale's range is 0–100, so the same scale places the SVG marks (viewBox width 100, stretched to the box
 *   with non-scaling strokes) and the HTML text labels (left: x%). Text is HTML so it is never stretched.
 * - The lanes are an ordered list of links with their dates as text, so the chart reads without the marks; every
 *   SVG is aria-hidden.
 * - Desktop: labels in a left column, marks on a shared axis. Mobile: the label and dates sit above each bar, so
 *   the full width goes to the axis and nothing scrolls.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Months since year 0, so ranges are simple subtraction. */
const idx = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return y * 12 + (m - 1);
};
const monthDate = (m: number) => new Date(Date.UTC(Math.floor(m / 12), m % 12, 1));

// Build time stands in for "today" (static export).
const NOW_DATE = new Date();
const NOW =
  NOW_DATE.getFullYear() * 12 +
  NOW_DATE.getMonth() +
  (NOW_DATE.getDate() - 1) / new Date(NOW_DATE.getFullYear(), NOW_DATE.getMonth() + 1, 0).getDate();

const START = Math.min(...ENTRIES.map((e) => idx(e.from)));
const END = Math.max(Math.ceil(NOW), ...ENTRIES.filter((e) => e.to !== "present" && !e.approx).map((e) => idx(e.to) + 1));

/** Month index (fractional allowed) -> Date, for the time scale. */
const toDate = (m: number) => {
  const whole = Math.floor(m);
  const a = monthDate(whole).getTime();
  const b = monthDate(whole + 1).getTime();
  return new Date(a + (b - a) * (m - whole));
};
const x = scaleUtc<number>({ domain: [monthDate(START), monthDate(END)], range: [0, 100] });
const xm = (m: number) => x(toDate(m));
const pct = (m: number) => `${xm(m).toFixed(3)}%`;

function span(e: Entry): [number, number] {
  const s = idx(e.from);
  if (e.to === "present") return [s, NOW];
  return [s, Math.min(idx(e.to) + 1, e.approx ? NOW : Infinity)];
}

type Tick = { m: number; label: string; year: boolean };
const TICKS: Tick[] = [];
for (let m = START; m < END; m++) {
  const month = m % 12;
  const year = Math.floor(m / 12);
  if (m === START) TICKS.push({ m, label: `${MONTHS[month]} ${year}`, year: true });
  else if (month === 0) TICKS.push({ m, label: String(year), year: true });
  else if (month % 3 === 0 && NOW - m > 1.6) TICKS.push({ m, label: MONTHS[month], year: false });
}
const YEAR_LINES = TICKS.filter((t) => t.year && t.m !== START);
const QUARTERS = TICKS.filter((t) => !t.year);
const YEARS = TICKS.filter((t) => t.year);

/** Every SVG here is stretched to its box: strokes keep their width. */
const svgClass = "absolute inset-0 size-full overflow-visible [&_*]:[vector-effect:non-scaling-stroke]";

/** Year gridlines and the "now" line, repeated in every lane so they run unbroken down the chart. */
function Gridlines() {
  return (
    <svg aria-hidden className={cn(svgClass, "pointer-events-none")} viewBox="0 0 100 1" preserveAspectRatio="none">
      {YEAR_LINES.map((t) => (
        <Line key={t.m} from={{ x: xm(t.m), y: 0 }} to={{ x: xm(t.m), y: 1 }} stroke="var(--grid)" strokeWidth={1} />
      ))}
      <Line from={{ x: xm(NOW), y: 0 }} to={{ x: xm(NOW), y: 1 }} stroke="var(--annotation)" strokeWidth={1} strokeDasharray="4 4" />
    </svg>
  );
}

const BAR_H = 8;

function Mark({ e }: { e: Entry }) {
  const [s, t] = span(e);
  return (
    <svg aria-hidden className={svgClass} viewBox={`0 0 100 ${BAR_H}`} preserveAspectRatio="none">
      {e.point ? (
        <Line
          from={{ x: xm(s + 0.5), y: -3 }}
          to={{ x: xm(s + 0.5), y: BAR_H + 3 }}
          stroke="var(--primary)"
          strokeWidth={3}
        />
      ) : (
        <Bar
          x={xm(s)}
          y={0}
          width={xm(t) - xm(s)}
          height={BAR_H}
          fill="var(--primary)"
          fillOpacity={e.approx ? 0.2 : 1}
          stroke={e.approx ? "var(--primary)" : "none"}
          strokeWidth={1}
          strokeDasharray={e.approx ? "3 2" : undefined}
        />
      )}
    </svg>
  );
}

function LaneLabel({ e, className }: { e: Entry; className?: string }) {
  return (
    <span className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      <a
        href={`#${e.id}`}
        className="rounded-sm type-small font-medium text-foreground hover:text-primary hover:underline hover:decoration-1 hover:underline-offset-[0.2em]"
      >
        {e.short}
      </a>
      <span className="tabular type-caption text-muted-foreground">{e.dates}</span>
    </span>
  );
}

function Legend() {
  return (
    <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-4 gap-y-1 type-caption text-foreground">
      <li className="inline-flex items-center gap-2">
        <span aria-hidden className="h-2 w-4 bg-primary" />
        Dated span
      </li>
      <li className="inline-flex items-center gap-2">
        <span aria-hidden className="h-3.5 w-[3px] bg-primary" />
        Single event
      </li>
      <li className="inline-flex items-center gap-2">
        <span aria-hidden className="h-2 w-4 border border-dashed border-primary bg-primary/20" />
        Dated by year only
      </li>
      <li className="inline-flex items-center gap-2">
        <span aria-hidden className="h-3 w-0 border-l border-dashed border-annotation" />
        Now
      </li>
    </ul>
  );
}

const GRID = "grid grid-cols-1 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-x-6";
const AXIS_H = 28;

export function RecordTimeline() {
  return (
    <FigureFrame
      title="The record by date"
      titleAs="h2"
      legend={<Legend />}
      caption="One lane per entry, oldest first. Bars run from an entry’s first month to its last; open-ended ones run to now. Every entry is written out under Experience."
      className="[print-color-adjust:exact]"
    >
      <div className="relative">
        {/* Axis: year ticks full height, quarter ticks short (desktop only), the axis line along the bottom. */}
        <div className={GRID} aria-hidden>
          <div className="hidden md:block" />
          <div className="relative h-7">
            <svg className={svgClass} viewBox={`0 0 100 ${AXIS_H}`} preserveAspectRatio="none">
              <AxisTop
                scale={x}
                top={AXIS_H}
                tickValues={YEARS.map((t) => monthDate(t.m))}
                tickLength={AXIS_H}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickComponent={() => null}
              />
              <AxisTop
                scale={x}
                top={AXIS_H}
                hideAxisLine
                tickValues={QUARTERS.map((t) => monthDate(t.m))}
                tickLength={6}
                tickStroke="var(--border-strong)"
                tickClassName="max-md:hidden"
                tickComponent={() => null}
              />
            </svg>
            {TICKS.map((t) => (
              <span
                key={t.m}
                className={cn(
                  "absolute top-0 pl-1 tabular type-caption whitespace-nowrap text-subtle",
                  !t.year && "hidden md:block",
                )}
                style={{ left: pct(t.m) }}
              >
                {t.m === START ? (
                  <>
                    <span className="md:hidden">{Math.floor(t.m / 12)}</span>
                    <span className="hidden md:inline">{t.label}</span>
                  </>
                ) : (
                  t.label
                )}
              </span>
            ))}
            <span
              className="absolute top-0 -translate-x-full pr-1 tabular type-caption whitespace-nowrap text-muted-foreground"
              style={{ left: pct(NOW) }}
            >
              Now
            </span>
          </div>
        </div>

        <ol>
          {ENTRIES.map((e) => (
            <li key={e.id} className={GRID}>
              <LaneLabel e={e} className="hidden py-2 md:flex md:flex-col md:gap-0" />
              <div className="relative min-h-10">
                <Gridlines />
                <LaneLabel e={e} className="relative pt-3 md:hidden [&>*]:bg-background" />
                <div className="relative flex h-6 items-center md:absolute md:inset-0 md:h-auto">
                  <div className="relative h-2 w-full">
                    <Mark e={e} />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </FigureFrame>
  );
}
