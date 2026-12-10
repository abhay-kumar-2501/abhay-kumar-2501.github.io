"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";


import { FAN_RUNS, RUN_POINTS, quantileOfSorted } from "@/lib/montecarlo";

import { fanStore, type FanStore } from "./fan-store";
import { FanView, type HighlightStyle } from "./fan-view";

/**
 * Mounts a FanView on `canvas`, sized to `stage` (its width, height and `--strip`, the landing strip's width in px),
 * attached to the page's one FanStore and told when it is on screen.
 * - The first picture: if the fan has not moved yet it equals the server's still frame, so it is built in slices and,
 *   when complete, `data-ready` goes on the stage in the same frame the canvas is first drawn (CSS swaps the still
 *   for the canvas). If the fan has moved on (back on Home after visiting another page) it is built before the first
 *   paint, so the stale still is never seen.
 * - Resizes go straight to the view from a ResizeObserver (after layout, before paint), so the canvas never blanks.
 */
export function useFanView(
  stage: RefObject<HTMLElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  highlight: HighlightStyle,
) {
  const view = useRef<FanView | null>(null);
  const style = useRef(highlight);
  useLayoutEffect(() => {
    const el = stage.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const store = fanStore();
    const v = new FanView(store, cv, { highlight: style.current, onReady: () => el.setAttribute("data-ready", "") });
    view.current = v;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const strip = parseFloat(getComputedStyle(el).getPropertyValue("--strip")) || 0;
      v.resize(box.width, box.height, strip);
    };
    measure();
    if (store.simT > 0) v.buildNow();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver((entries) => v.setInView(entries.some((e) => e.isIntersecting)));
    io.observe(el);
    const detach = store.attach(v);
    return () => {
      ro.disconnect();
      io.disconnect();
      detach();
      view.current = null;
    };
  }, [stage, canvas]);
  return view;
}

type StoreState = { version: number; paused: boolean; reduced: boolean };
const SERVER_STATE: StoreState = { version: 0, paused: false, reduced: false };
let lastState: StoreState = SERVER_STATE;

function snapshot(): StoreState {
  const s = fanStore();
  if (s.version !== lastState.version || s.paused !== lastState.paused || s.reduced !== lastState.reduced)
    lastState = { version: s.version, paused: s.paused, reduced: s.reduced };
  return lastState;
}

/** The store's React-facing state: bumps on every landing, pause and reduced-motion change. */
export function useFanState(): StoreState {
  return useSyncExternalStore(
    (fn) => fanStore().subscribe(fn),
    snapshot,
    () => SERVER_STATE,
  );
}

/** True after hydration (client-only values may be shown). */
export function useHydrated() {
  const [on, setOn] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- flips once after hydration
  useEffect(() => setOn(true), []);
  return on;
}

/* ------------------------------------------------------------------ reading the stored runs */

const column = new Float64Array(FAN_RUNS);

/** The stored runs' values at a whole year, sorted (computed on demand for the read year only). */
export function sortedAt(store: FanStore, year: number): Float64Array {
  const m = 12 * year;
  for (let s = 0; s < FAN_RUNS; s++) column[s] = store.runs[s * RUN_POINTS + m];
  return column.sort();
}

export const quantileAt = (store: FanStore, year: number, p: number) => quantileOfSorted(sortedAt(store, year), p);

/** The stored run nearest a value at a year (smallest difference in log value), or -1 left of year 2. */
export function nearestSlot(store: FanStore, year: number, value: number): number {
  if (year < 2) return -1;
  const m = 12 * year;
  const target = Math.log(value);
  let best = -1;
  let bestD = Infinity;
  for (let s = 0; s < FAN_RUNS; s++) {
    const d = Math.abs(Math.log(store.runs[s * RUN_POINTS + m]) - target);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** Dollar amount to two decimals: 3.0213 -> "$3.02". */
export const dollars = (v: number) => `$${v.toFixed(2)}`;
