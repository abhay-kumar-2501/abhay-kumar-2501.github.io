"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { clamp } from "es-toolkit";

import { Button } from "@/components/ui/button";
import { FAN_RUNS, RUN_MONTHS, RUN_POINTS, RUN_YEARS, quantileOfSorted } from "@/lib/montecarlo";

import { fanStore } from "./fan-store";
import { FanPauseButton, FanPlot } from "./monte-carlo-stage";
import { dollars, nearestSlot, sortedAt, useFanState, useFanView } from "./use-fan-view";

/**
 * The full tool for the curious visitor (Home's "How the fan works" section): a second view of the same simulation
 * (the hero's runs, clock and Pause), with the same reference lines.
 *
 * - Read a year: pointer over the fan, a horizontal drag on touch, or Left/Right when focused (Page Up/Down 5 years,
 *   Home/End). A rule snaps to the whole year and the reading line says where the last 600 runs are.
 * - Inspect a run: the stored run nearest the pointer at that year (smallest difference in log value; none left of
 *   year 2) is drawn at 1.25px ink with its tick. Keyboard: Up/Down step through the runs by value at that year.
 * - Follow a run: click, tap or Enter pins the highlighted run (with a dot at the read year); a second click on it,
 *   Escape or "Stop following" releases it, and so does the run leaving the last 600.
 * - Leaving the fan, blur or Escape (when not following) clears the reading. A vertical swipe scrolls the page
 *   (`touch-pan-y`, the browser cancels the pointer).
 * - The fan is a `role="slider"` (Year, 0 to 20) whose value text is the reading. No live region.
 * - Check rows: the median of every run so far after 20 years (the whole pool, as the hero and the density bar read
 *   it) against history's median.
 */

type Copy = { historyMedian: number; historyCount: number };

const TAP_SLOP = 8;

export function FanExplorer({ chrome, history }: { chrome: ReactNode; history: Copy }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useFanView(stage, canvas, { width: 1.25, alpha: 1 });
  const { version } = useFanState();

  const [year, setYear] = useState<number | null>(null);
  /** The highlighted and the followed run, by run number (slots are reused as runs land). */
  const [highlight, setHighlight] = useState<number | null>(null);
  const [follow, setFollow] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  /** Counts the visitor's own inputs: the slider's spoken value text changes only with one, never on a landing. */
  const [inputs, setInputs] = useState(0);
  const [pool, setPool] = useState<{ median: number; count: number } | null>(null);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const store = () => fanStore();
  const slotOf = (id: number | null) => (id === null ? -1 : store().slotOf(id));
  const shown = follow ?? highlight;

  // Push the overlay to the canvas whenever what is read changes, and after every landing.
  useEffect(() => {
    const s = store();
    const followSlot = slotOf(follow);
    if (follow !== null && followSlot < 0) {
      // The followed run left the last 600.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- released by the store's landing
      setFollow(null);
      return;
    }
    const slot = slotOf(shown);
    view.current?.setOverlay({ year, slot, dot: follow !== null && slot >= 0 });
    // The whole pool, as the hero and the density bar read it (not just the last 600).
    const all = Float64Array.from(s.pool.subarray(0, s.poolSize)).sort();
    setPool({ median: quantileOfSorted(all, 0.5), count: all.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- store() and slotOf read the module store
  }, [year, highlight, follow, version, view]);

  const pointAt = (e: PointerEvent<HTMLDivElement>) => {
    const v = view.current;
    if (!v) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const y = clamp(Math.round(((e.clientX - box.left) / Math.max(1, v.plotWidth)) * RUN_YEARS), 0, RUN_YEARS);
    const slot = nearestSlot(store(), y, v.valueAt(e.clientY - box.top));
    return { year: y, id: slot < 0 ? null : store().ids[slot] };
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
      const order = Array.from({ length: FAN_RUNS }, (_, i) => i).sort(
        (a, b) => s.runs[a * RUN_POINTS + m] - s.runs[b * RUN_POINTS + m] || s.ids[a] - s.ids[b],
      );
      const cur = slotOf(shown);
      const at = cur < 0 ? Math.floor(FAN_RUNS / 2) - (e.key === "ArrowUp" ? 1 : 0) : order.indexOf(cur);
      const next = order[clamp(at + (e.key === "ArrowUp" ? 1 : -1), 0, FAN_RUNS - 1)];
      setYear(y);
      if (follow !== null) setFollow(s.ids[next]);
      else setHighlight(s.ids[next]);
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
    if (year === 0) text = "At the start every run is at $1.00.";
    else {
      const sorted = sortedAt(s, year);
      const q = (p: number) => quantileOfSorted(sorted, p);
      text = `After ${year} ${year === 1 ? "year" : "years"}, half of the last 600 runs are above ${dollars(q(0.5))} and 9 in 10 are between ${dollars(q(0.05))} and ${dollars(q(0.95))}.`;
    }
    const slot = slotOf(shown);
    if (slot >= 0)
      text += ` This run is at ${dollars(s.runs[slot * RUN_POINTS + 12 * year])} here and ends at ${dollars(s.runs[slot * RUN_POINTS + RUN_MONTHS])}.`;
    return text;
  })();

  // Screen readers re-announce a focused slider's value text whenever it changes, so the spoken reading is frozen
  // between inputs (a landing every 20s changes the live one). The visible reading stays live.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `reading` is deliberately read only on an input
  const spoken = useMemo(() => reading, [year, shown, inputs]);

  return (
    <div>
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
        className="mb-7 h-[260px] touch-pan-y [--strip:0px] sm:h-[320px]"
      />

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
          <FanPauseButton />
        </div>
      </div>

      <table className="mt-6 w-full max-w-measure type-small rule-t [--rule-color:var(--rule-head-color)] [--rule-fade:3rem] [--rule-width:var(--rule-head-width)]">
        <caption className="sr-only">The simulation checked against history</caption>
        <tbody>
          <tr className="rule-b [--rule-color:var(--border)] [--rule-fade:3rem] [--rule-width:1px]">
            <th scope="row" className="py-2 pr-4 text-left font-normal text-muted-foreground">
              Median of all {pool === null ? "" : pool.count.toLocaleString("en-US")} runs so far after 20 years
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
