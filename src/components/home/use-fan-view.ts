"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

import { FAN_RUNS, RUN_POINTS } from "@/lib/montecarlo";

import { fanStore, type FanSnapshot, type FanStore } from "./fan-store";
import { FanView, type HighlightStyle } from "./fan-view";

/** The run starts when this much of the plot's height has been on screen (or all of it, if shorter) ... */
const ARM_PX = 120;
/** ... for this long. */
const ARM_MS = 300;
const THRESHOLDS = Array.from({ length: 21 }, (_, i) => i / 20);

/**
 * Mounts a FanView on `canvas`, sized to `stage` (its width, height and `--strip`, the landing strip's width in px),
 * attached to the page's one FanStore and told when it is on screen and when it is armed (120px of the plot on
 * screen for 300ms: the store starts the run on the first armed view).
 * - The first picture is built before the first paint, for the store's present state (empty before the run, the
 *   run as it stands, or the finished fan), and `data-ready` goes on the stage in the same task.
 * - Resizes go straight to the view from a ResizeObserver (after layout, before paint), so the canvas never blanks.
 */
export function useFanView(
  stage: RefObject<HTMLElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  options: { highlight: HighlightStyle; rug?: boolean },
) {
  const view = useRef<FanView | null>(null);
  const opts = useRef(options);
  useLayoutEffect(() => {
    const el = stage.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const store = fanStore();
    const v = new FanView(store, cv, {
      highlight: opts.current.highlight,
      rug: opts.current.rug ?? false,
      onReady: () => el.setAttribute("data-ready", ""),
    });
    view.current = v;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const strip = parseFloat(getComputedStyle(el).getPropertyValue("--strip")) || 0;
      v.resize(box.width, box.height, strip);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    let timer = 0;
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        v.setInView(e.isIntersecting);
        const enough = e.isIntersecting && e.intersectionRect.height >= Math.min(ARM_PX, e.boundingClientRect.height - 1);
        if (!enough) {
          window.clearTimeout(timer);
          timer = 0;
          if (v.armed) v.setArmed(false);
        } else if (!v.armed && !timer) {
          timer = window.setTimeout(() => {
            timer = 0;
            v.setArmed(true);
          }, ARM_MS);
        }
      },
      { threshold: THRESHOLDS },
    );
    io.observe(el);
    const detach = store.attach(v);
    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
      io.disconnect();
      detach();
      view.current = null;
    };
  }, [stage, canvas]);
  return view;
}

/** The pinned simulation's resting state, rendered on the server and during hydration. */
const SERVER_SNAPSHOT: FanSnapshot = {
  phase: "rest",
  landed: 10_000,
  figures: null,
  saying: { kind: "rest", median: 0 },
  reduced: false,
  sim: 0,
  announce: "",
};

/** The store's React-facing snapshot (at most 10 updates a second). The server and hydration see SERVER_SNAPSHOT. */
export function useFanState(): FanSnapshot {
  return useSyncExternalStore(
    (fn) => fanStore().subscribe(fn),
    () => fanStore().getSnapshot(),
    () => SERVER_SNAPSHOT,
  );
}

/** True after hydration (client-only values may be shown). */
export function useHydrated() {
  const [on, setOn] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- flips once after hydration
  useEffect(() => setOn(true), []);
  return on;
}

/* ------------------------------------------------------------------ reading the drawn runs */

const column = new Float64Array(FAN_RUNS);

/** The landed drawn runs' values at a whole year, sorted (computed on demand for the read year only). */
export function sortedAt(store: FanStore, year: number): Float64Array {
  const n = store.landedDrawn;
  const m = 12 * year;
  for (let i = 0; i < n; i++) column[i] = store.runs[i * RUN_POINTS + m];
  return column.subarray(0, n).sort();
}

/** The landed drawn run nearest a value at a year (smallest difference in log value), or -1 left of year 2. */
export function nearestSlot(store: FanStore, year: number, value: number): number {
  if (year < 2) return -1;
  const m = 12 * year;
  const target = Math.log(value);
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < store.landedDrawn; i++) {
    const d = Math.abs(Math.log(store.runs[i * RUN_POINTS + m]) - target);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Dollar amount to two decimals: 3.0213 -> "$3.02". */
export const dollars = (v: number) => `$${v.toFixed(2)}`;
