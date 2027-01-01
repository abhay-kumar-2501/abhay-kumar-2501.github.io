"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { clamp } from "es-toolkit";

import { Button } from "@/components/ui/button";
import { RUN_MONTHS, RUN_POINTS, RUN_YEARS, RUNS, quantileOfSorted } from "@/lib/montecarlo";

import { FanRunButton } from "./fan-readout";
import { fanStore } from "./fan-store";
import { FanDensityBar, type BarPinned } from "./fan-density-bar";
import { FanPlot } from "./fan-plot";
import { dollars, nearestSlot, sortedAt, useFanState, useFanView, useHydrated } from "./use-fan-view";

/**
 * The full tool for the curious visitor (Work's "How the fan works" section): the page's view of the simulation
 * (fan-store.ts: it runs once this plot is on screen), with history's reference lines and, in the `--strip` at the
 * 20-year edge, the density bar (fan-density-bar.tsx: where every run ended, read by hover, tap or keys; a sibling
 * of the plot, so its pointer and keys never reach the plot's slider).
 *
 * - Read a year: pointer over the fan, a horizontal drag on touch, or Left/Right when focused (Page Up/Down 5 years,
 *   Home/End). A rule snaps to the whole year and the reading line says where the drawn runs are.
 * - Inspect a run: the drawn run nearest the pointer at that year (smallest difference in log value; none left of
 *   year 2) is drawn at 1.25px ink. Keyboard: Up/Down step through the runs by value at that year.
 * - Follow a run: click, tap or Enter pins the highlighted run (with a dot at the read year); a second click on it,
 *   Escape or "Stop following" releases it, and so does "Simulate again".
 * - Leaving the fan, blur or Escape (when not following) clears the reading. A vertical swipe scrolls the page
 *   (`touch-pan-y`, the browser cancels the pointer).
 * - The fan is a `role="slider"` (Year, 0 to 20) whose value text is the reading. No live region.
 * - Check rows: the median of the runs counted so far after 20 years (all 10,000 at rest, as the density
 *   bar read them) against history's median.
 */

type Copy = { historyMedian: number; historyCount: number };

const TAP_SLOP = 8;

export function FanExplorer({ chrome, history, bar }: { chrome: ReactNode; history: Copy; bar: BarPinned }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useFanView(stage, canvas, { highlight: { width: 1.25, alpha: 1 }, rug: true });
  const { landed, sim, figures, announce } = useFanState();
  const hydrated = useHydrated();

  const [year, setYear] = useState<number | null>(null);
  /** The highlighted and the followed drawn run, by index (valid until Run again). */
  const [highlight, setHighlight] = useState<number | null>(null);
  const [follow, setFollow] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  /** Counts the visitor's own inputs: the slider's spoken value text changes only with one, never on a landing. */
  const [inputs, setInputs] = useState(0);
  const [seen, setSeen] = useState(sim);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const store = () => fanStore();
  const slotOf = (i: number | null) => (i === null || i >= store().landedDrawn ? -1 : i);
  const shown = follow ?? highlight;

  // Run again: the runs read or followed are gone.
  if (sim !== seen) {
    setSeen(sim);
    setHighlight(null);
    setFollow(null);
  }

  // Push the overlay to the canvas whenever what is read changes, and as runs land.
  useEffect(() => {
    const slot = slotOf(shown);
    view.current?.setOverlay({ year, slot, dot: follow !== null && slot >= 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- store() and slotOf read the module store
  }, [year, highlight, follow, landed, sim, view]);

  // The median at the latest checkpoint, so it changes only at a checkpoint.
  const pool = hydrated && figures ? { median: figures.p50, count: figures.n } : null;

  const pointAt = (e: PointerEvent<HTMLDivElement>) => {
    const v = view.current;
    if (!v) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const y = clamp(Math.round(((e.clientX - box.left) / Math.max(1, v.plotWidth)) * RUN_YEARS), 0, RUN_YEARS);
    const slot = nearestSlot(store(), y, v.valueAt(e.clientY - box.top));
    return { year: y, id: slot < 0 ? null : slot };
  };
  const readPointer = (e: PointerEvent<HTMLDivElement>) => {
    const p = pointAt(e);
    if (!p) return null;
    setTouched(true);
    setInputs((n) => n + 1);
    setYear(p.year);
    setHighlight(p.id);
    return p;
  };
  const toggleFollow = (id: number | null) => {
    if (id === null) return;
    setFollow((f) => (f === id ? null : id));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    press.current = { x: e.clientX, y: e.clientY, moved: false };
    if (e.pointerType !== "mouse") readPointer(e);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP) p.moved = true;
    if (e.pointerType === "mouse" || e.buttons > 0) readPointer(e);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    press.current = null;
    if (!p || p.moved) return;
    // A click or a tap: follow the run under it (or release it if it is the followed one).
    const hit = readPointer(e);
    toggleFollow(hit?.id ?? null);
  };
  const clear = () => {
    if (follow !== null) {
      setHighlight(null);
      return;
    }
    setYear(null);
    setHighlight(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageDown: -5, PageUp: 5 };
    const y = year ?? RUN_YEARS;
    let handled = true;
    if (e.key in step) setYear(clamp(y + step[e.key], 0, RUN_YEARS));
    else if (e.key === "Home") setYear(0);
    else if (e.key === "End") setYear(RUN_YEARS);
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      // Step through the runs in order of value at the read year.
      const s = store();
      const m = 12 * y;
      const n = s.landedDrawn;
      if (n === 0) return;
      const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => s.runs[a * RUN_POINTS + m] - s.runs[b * RUN_POINTS + m] || a - b);
      const cur = slotOf(shown);
      const at = cur < 0 ? Math.floor(n / 2) - (e.key === "ArrowUp" ? 1 : 0) : order.indexOf(cur);
      const next = order[clamp(at + (e.key === "ArrowUp" ? 1 : -1), 0, n - 1)];
      setYear(y);
      if (follow !== null) setFollow(next);
      else setHighlight(next);
    } else if (e.key === "Enter") toggleFollow(shown);
    else if (e.key === "Escape") {
      if (follow !== null) setFollow(null);
      else {
        setYear(null);
        setHighlight(null);
      }
    } else handled = false;
    if (handled) {
      e.preventDefault();
      setTouched(true);
      setInputs((n) => n + 1);
    }
  };

  const reading = (() => {
    if (year === null) return null;
    const s = store();
    let text: string;
    const n = s.landedDrawn;
    if (year === 0) text = "At the start every run is at $1.00.";
    else if (n < 2) text = "The runs are still being drawn.";
    else {
      const sorted = sortedAt(s, year);
      const q = (p: number) => quantileOfSorted(sorted, p);
      const runs = n === 600 ? "the 600 drawn runs" : `the ${n} runs drawn so far`;
      text = `After ${year} ${year === 1 ? "year" : "years"}, half of ${runs} are above ${dollars(q(0.5))} and 9 in 10 are between ${dollars(q(0.05))} and ${dollars(q(0.95))}.`;
    }
    const slot = slotOf(shown);
    if (slot >= 0)
      text += ` This run is at ${dollars(s.runs[slot * RUN_POINTS + 12 * year])} here and ends at ${dollars(s.runs[slot * RUN_POINTS + RUN_MONTHS])}.`;
    return text;
  })();

  // Screen readers re-announce a focused slider's value text whenever it changes, so the spoken reading is frozen
  // between inputs (landings change the live one). The visible reading stays live.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `reading` is deliberately read only on an input
  const spoken = useMemo(() => reading, [year, shown, inputs]);

  return (
    <div>
      <div className="relative mb-7 h-[260px] [--strip:16px] sm:h-[320px] sm:[--strip:22px]">
        <FanPlot
          stageRef={stage}
          canvasRef={canvas}
          chrome={chrome}
          tabIndex={0}
          role="slider"
          aria-label="Year"
          aria-valuemin={0}
          aria-valuemax={RUN_YEARS}
          aria-valuenow={year ?? undefined}
          aria-valuetext={spoken ?? "No year read. Left and Right read a year, Up and Down step through the runs, Enter follows a run."}
          onKeyDown={onKeyDown}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible") && year === null) setYear(RUN_YEARS);
          }}
          onBlur={clear}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") clear();
          }}
          onPointerCancel={() => {
            press.current = null;
          }}
          className="h-full touch-pan-y"
        />
        <FanDensityBar view={view} pinned={bar} />
      </div>

      <div className="flex items-start gap-4">
        <p className="min-h-[4lh] flex-1 type-small tabular sm:min-h-[2lh] xl:min-h-[1lh]">
          {reading ??
            (touched ? null : (
            <span className="text-muted-foreground">
              <span className="sm:hidden">Drag across the fan to read a year. Tap a line to follow that run.</span>
              <span className="hidden sm:inline">Move across the fan to read a year. Click a line to follow that run.</span>
            </span>
            ))}
        </p>
        <div className="-mt-1.5 flex shrink-0 items-center gap-2">
          {follow !== null && (
            <Button variant="ghost" className="h-8" onClick={() => setFollow(null)}>
              Stop following
            </Button>
          )}
          <FanRunButton />
        </div>
      </div>
      {/* Announces only the end of a simulation the visitor asked for. */}
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      <table className="mt-6 w-full max-w-measure type-small rule-t [--rule-color:var(--rule-head-color)] [--rule-fade:3rem] [--rule-width:var(--rule-head-width)]">
        <caption className="sr-only">The simulation checked against history</caption>
        <tbody>
          <tr className="rule-b [--rule-color:var(--border)] [--rule-fade:3rem] [--rule-width:1px]">
            <th scope="row" className="py-2 pr-4 text-left font-normal text-muted-foreground">
              {pool === null || pool.count === RUNS
                ? `Median of all ${RUNS.toLocaleString("en-US")} runs after 20 years`
                : `Median of the ${pool.count.toLocaleString("en-US")} runs so far after 20 years`}
            </th>
            <td className="w-20 py-2 text-right tabular">{pool === null ? "" : dollars(pool.median)}</td>
          </tr>
          <tr className="rule-b [--rule-color:var(--border-strong)] [--rule-fade:3rem] [--rule-style:double] [--rule-width:3px]">
            <th scope="row" className="py-2 pr-4 pb-3 text-left font-normal text-muted-foreground">
              Median of the {history.historyCount.toLocaleString("en-US")} historical 20-year stretches
            </th>
            <td className="w-20 py-2 pb-3 text-right tabular">{dollars(history.historyMedian)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
