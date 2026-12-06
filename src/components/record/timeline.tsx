import { FigureFrame } from "@/components/content/figure-frame";
import { cn } from "@/lib/utils";

import { ENTRIES, type Entry } from "./data";

/**
 * Static lanes chart of the real dates (plan §8: Timeline strip, Tone down). One lane per entry, in the ledger's
 * order. Server-rendered from the entries' from/to months; "now" is the build date (no client clock).
 * The lanes are an ordered list of links with their dates as text, so the chart reads without the bars; the bars
 * and gridlines are aria-hidden.
 * Desktop: labels in a left column, bars on a shared axis. Mobile: the label and dates sit above each bar, so the
 * full width goes to the axis and nothing scrolls.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Months since year 0, so ranges are simple subtraction. */
const idx = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return y * 12 + (m - 1);
};

// Build time stands in for "today" (static export).
const NOW_DATE = new Date();
const NOW =
  NOW_DATE.getFullYear() * 12 +
  NOW_DATE.getMonth() +
  (NOW_DATE.getDate() - 1) / new Date(NOW_DATE.getFullYear(), NOW_DATE.getMonth() + 1, 0).getDate();

const START = Math.min(...ENTRIES.map((e) => idx(e.from)));
const END = Math.max(Math.ceil(NOW), ...ENTRIES.filter((e) => e.to !== "present" && !e.approx).map((e) => idx(e.to) + 1));
const pct = (m: number) => `${(((m - START) / (END - START)) * 100).toFixed(3)}%`;

function span(e: Entry): [number, number] {
  const s = idx(e.from);
  if (e.to === "present") return [s, NOW];
  return [s, Math.min(idx(e.to) + 1, e.approx ? NOW : Infinity)];
}

type Tick = { m: number; label: string; year: boolean; desktopOnly: boolean };
const TICKS: Tick[] = [];
for (let m = START; m < END; m++) {
  const month = m % 12;
  const year = Math.floor(m / 12);
  if (m === START) TICKS.push({ m, label: `${MONTHS[month]} ${year}`, year: true, desktopOnly: false });
  else if (month === 0) TICKS.push({ m, label: String(year), year: true, desktopOnly: false });
  else if (month % 3 === 0 && NOW - m > 1.6) TICKS.push({ m, label: MONTHS[month], year: false, desktopOnly: true });
}
const YEAR_LINES = TICKS.filter((t) => t.year && t.m !== START);

/** Year gridlines and the "now" line, repeated in every lane so they run unbroken down the chart. */
function Gridlines() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {YEAR_LINES.map((t) => (
        <span key={t.m} className="absolute inset-y-0 w-px bg-grid" style={{ left: pct(t.m) }} />
      ))}
      <span className="absolute inset-y-0 border-l border-dashed border-annotation" style={{ left: pct(NOW) }} />
    </div>
  );
}

function Mark({ e }: { e: Entry }) {
  const [s, t] = span(e);
  if (e.point) {
    return (
      <svg
        aria-hidden
        viewBox="0 0 12 12"
        className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 fill-primary"
        style={{ left: pct(s + 0.5) }}
      >
        <path d="M6 0 12 6 6 12 0 6Z" />
      </svg>
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "absolute top-1/2 h-2 -translate-y-1/2",
        e.approx ? "border border-dashed border-primary bg-primary/20" : "bg-primary"
      )}
      style={{ left: pct(s), width: `calc(${pct(t)} - ${pct(s)})` }}
    />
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
        <svg aria-hidden viewBox="0 0 12 12" className="size-3 fill-primary">
          <path d="M6 0 12 6 6 12 0 6Z" />
        </svg>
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

export function RecordTimeline() {
  return (
    <FigureFrame
      title="The record by date"
      legend={<Legend />}
      caption="One lane per entry, oldest first. Bars run from an entry’s first month to its last; open-ended ones run to now. Every entry is written out under Experience."
      className="[print-color-adjust:exact]"
    >
      <div className="relative">
        {/* Axis */}
        <div className={cn(GRID, "border-b border-strong")} aria-hidden>
          <div className="hidden md:block" />
          <div className="relative h-7">
            {TICKS.map((t) => (
              <span
                key={t.m}
                className={cn(
                  "absolute bottom-0 border-l border-strong",
                  t.year ? "h-full" : "h-1.5",
                  t.desktopOnly && "hidden md:block"
                )}
                style={{ left: pct(t.m) }}
              >
                <span className="absolute top-0 left-1 tabular type-caption whitespace-nowrap text-subtle">
                  {t.m === START ? (
                    <>
                      <span className="md:hidden">{Math.floor(t.m / 12)}</span>
                      <span className="hidden md:inline">{t.label}</span>
                    </>
                  ) : (
                    t.label
                  )}
                </span>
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
                <div className="relative h-6 md:absolute md:inset-0 md:h-auto">
                  <Mark e={e} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </FigureFrame>
  );
}
