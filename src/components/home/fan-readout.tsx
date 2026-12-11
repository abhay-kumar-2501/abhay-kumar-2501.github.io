"use client";

import { ArrowClockwise, FastForward } from "@phosphor-icons/react";
import { scaleLog } from "@visx/scale";
import { useRef } from "react";
import { useResizeObserver } from "usehooks-ts";

import { Button } from "@/components/ui/button";
import { FAN_RUNS, RUNS, blockCount } from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { INDEX, Y_DOMAIN } from "./fan-geometry";
import { fanStore, type Saying } from "./fan-store";
import { useFanState, useHydrated } from "./use-fan-view";

/**
 * The hero's readouts, all HTML text (never canvas text), each changing at a rate a person can read:
 * - FanReadout: the counter ("4,812 of 10,000 runs"; "10,000 runs" at rest; each digit in its own tabular box, the
 *   commas outside them, so the number never shimmers), the one button, and the sentence saying what the system is
 *   doing (at most twice a second, except the first run's year, five times a second). The row is aria-hidden (it
 *   would chatter); a polite live region announces only the end of a run the visitor asked for.
 * - FanEndLabels: 90th, Median and 10th of the runs counted so far, right of the density bar. Hidden until 25 runs,
 *   they change only at the checkpoints: the text changes at once (never tweened) and the label glides to its new
 *   level (400ms, the site's curve, transform only), at least 20px apart.
 * - FanDescription: the figure's hidden description, rewritten when a run the visitor asked for finishes.
 * The server HTML and hydration show the pinned seed's finished state. With JavaScript and motion, these are hidden
 * until hydration (as the still), so the finished text never flashes before the run.
 */

export type EndFigures = { p10: number; p50: number; p90: number };

const money = (v: number) => `$${v.toFixed(2)}`;
const YEARS = blockCount(INDEX);
const FIRST_YEAR = 1871;
const LAST_YEAR = FIRST_YEAR + YEARS - 1;
/** Hidden before hydration with JavaScript and motion; inline `visibility` shows it after. */
const BEFORE_HYDRATION = "motion-safe:[.js_&]:invisible";

/** "4,812" with every digit in its own tabular box and the commas outside them. */
function Count({ n }: { n: number }) {
  return n
    .toLocaleString("en-US")
    .split("")
    .map((c, i) =>
      c === "," ? (
        <span key={i}>,</span>
      ) : (
        <span key={i} className="[font-variant-numeric:lining-nums_tabular-nums]">
          {c}
        </span>
      ),
    );
}

function Sentence({ saying, median }: { saying: Saying; median: number }) {
  switch (saying.kind) {
    case "ready":
      return <>{`Reading ${YEARS} calendar years of returns, ${FIRST_YEAR} to ${LAST_YEAR}.`}</>;
    case "drawing":
      return <>{`Run 1 is drawing year ${saying.year} of 20, a replay of ${saying.replay}.`}</>;
    case "landed": {
      const short = `Run ${saying.run.toLocaleString("en-US")} ended at ${money(saying.ending)}.`;
      if (saying.run === 1) return <>{short}</>;
      return (
        <>
          <span className="sm:hidden">{short}</span>
          <span className="hidden sm:inline">
            {`Run ${saying.run.toLocaleString("en-US")} replayed ${saying.years.join(", ")} and 17 more years, and ended at ${money(saying.ending)}.`}
          </span>
        </>
      );
    }
    case "counting":
      return <>{`Counting runs ${(FAN_RUNS + 1).toLocaleString("en-US")} to ${RUNS.toLocaleString("en-US")}. Only the first ${FAN_RUNS} are drawn.`}</>;
    case "sorting":
      return <>{`Sorting ${RUNS.toLocaleString("en-US")} endings.`}</>;
    case "rest":
      return <>{`Finished ${RUNS.toLocaleString("en-US")} runs. The middle one ends at ${money(median)}.`}</>;
  }
}

/**
 * "Skip to the end" while the run draws (Phosphor FastForward), "Run again" at rest (ArrowClockwise): a ghost button,
 * the one control of the run and its stop (WCAG 2.2.2). Hidden without JavaScript (it would do nothing).
 */
export function FanRunButton({ className, explorer = false }: { className?: string; explorer?: boolean }) {
  const { phase } = useFanState();
  const hydrated = useHydrated();
  const skip = phase === "idle" || phase === "running";
  return (
    <Button
      variant="ghost"
      data-print="hide"
      className={cn("[html:not(.js)_&]:hidden", BEFORE_HYDRATION, className)}
      style={hydrated ? { visibility: "visible" } : undefined}
      onClick={() => (skip ? fanStore().skip() : fanStore().runAgain())}
    >
      {skip ? <FastForward weight="bold" aria-hidden /> : <ArrowClockwise weight="bold" aria-hidden />}
      {/* The explorer's own wording, so the page's two buttons never share a name. */}
      {skip ? (explorer ? "Finish the simulation" : "Skip to the end") : explorer ? "Simulate again" : "Run again"}
    </Button>
  );
}

export function FanReadout({ pinned, className }: { pinned: EndFigures; className?: string }) {
  const { phase, landed, saying, figures, announce } = useFanState();
  const hydrated = useHydrated();
  const shown = hydrated ? { visibility: "visible" as const } : undefined;
  const median = figures?.p50 ?? pinned.p50;
  return (
    <div className={className}>
      <div className="flex h-11 items-center justify-between gap-4">
        <p aria-hidden className={cn("type-small text-muted-foreground tabular whitespace-nowrap", BEFORE_HYDRATION)} style={shown}>
          {phase === "rest" ? (
            <>
              <span className="text-foreground">
                <Count n={RUNS} />
              </span>{" "}
              runs
            </>
          ) : (
            <>
              <span className="text-foreground">
                <Count n={landed} />
              </span>{" "}
              of <Count n={RUNS} /> runs
            </>
          )}
        </p>
        <FanRunButton className="-mr-1" />
      </div>
      <p
        aria-hidden
        // Two lines at every width: the longest sentence ("Run 212 replayed ... and ended at $5.02.") wraps in the
        // right half from 768px to about 1150px.
        className={cn("mb-2 min-h-[2lh] type-caption text-muted-foreground tabular", BEFORE_HYDRATION)}
        style={shown}
      >
        <Sentence saying={saying} median={median} />
      </p>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}

const yPercent = scaleLog<number>({ domain: Y_DOMAIN, range: [100, 0], clamp: true });
const MIN_GAP = 20;
const LABELS = [
  { key: "p90", label: "90th" },
  { key: "p50", label: "Median" },
  { key: "p10", label: "10th" },
] as const;

/** The end labels in the gutter right of the density bar (label left, figure flush right, Median in ink). */
export function FanEndLabels({ pinned }: { pinned: EndFigures }) {
  const { figures } = useFanState();
  const hydrated = useHydrated();
  const root = useRef<HTMLDivElement>(null);
  const { height = 0 } = useResizeObserver({ ref: root as React.RefObject<HTMLElement> });
  // The server and hydration: the pinned figures. After: the run's, from 25 runs on.
  const f: EndFigures | null = hydrated ? figures : pinned;
  const visible = f !== null;
  // Tops in px, then pushed at least MIN_GAP apart around the median.
  const pct = f ? LABELS.map(({ key }) => yPercent(f[key])) : [0, 50, 100];
  if (height > 0) {
    const px = pct.map((p) => (p / 100) * height);
    px[0] = Math.min(px[0], px[1] - MIN_GAP);
    px[2] = Math.max(px[2], px[1] + MIN_GAP);
    pct.splice(0, 3, ...px.map((v) => (v / height) * 100));
  }
  return (
    <div
      ref={root}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-y-0 right-0 w-[calc(var(--gutter)-8px)] transition-opacity motion-reduce:transition-none",
        visible ? "opacity-100 duration-150" : "opacity-0 duration-[400ms]",
        BEFORE_HYDRATION,
      )}
      style={hydrated ? { visibility: "visible" } : undefined}
    >
      {LABELS.map(({ key, label }, i) => (
        <div
          key={key}
          className="absolute inset-0 transition-transform duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `translateY(${pct[i].toFixed(3)}%)` }}
        >
          <span
            className={cn(
              "absolute top-0 right-0 flex w-full -translate-y-1/2 justify-between gap-1 type-caption leading-none whitespace-nowrap tabular",
              key === "p50" ? "text-foreground" : "text-subtle",
            )}
          >
            <span>{label}</span>
            <span>{f ? money(f[key]) : ""}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** The figure's hidden description: the pinned figures, or the figures of a run the visitor asked for once it ends. */
export function FanDescription({ lead, pinned }: { lead: string; pinned: EndFigures }) {
  const { announce, figures } = useFanState();
  const f = announce && figures ? figures : pinned;
  return (
    <p className="sr-only">
      {lead} Of {RUNS.toLocaleString("en-US")} runs, the middle one ends at {money(f.p50)}, 1 in 10 ends below{" "}
      {money(f.p10)} and 1 in 10 above {money(f.p90)}.
    </p>
  );
}
