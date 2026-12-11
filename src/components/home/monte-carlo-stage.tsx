"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { scaleLog } from "@visx/scale";
import { clamp } from "es-toolkit";

import { RUN_YEARS } from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { FanDensityBar, type BarPinned } from "./fan-density-bar";
import { Y_DOMAIN } from "./fan-geometry";
import { fanStore } from "./fan-store";
import { STILL_ONLY } from "./fan-still";
import { useDismiss, useTap } from "./use-tap";
import { dollars, nearestSlot, useFanState, useFanView, useHydrated } from "./use-fan-view";

/** A 3px halo in the page colour behind chart text. */
const HALO = "[-webkit-text-stroke:6px_var(--background)] [paint-order:stroke_fill]";
const yPercent = scaleLog<number>({ domain: Y_DOMAIN, range: [100, 0] });

/**
 * The fan's plot box, shared by the hero and the explorer: the canvas (and, for the hero, the still layers under it:
 * shown only without JavaScript, in print, and under reduced motion until the canvas is ready) inside a wrapper whose
 * top and bottom 28px fade out (one CSS mask for both, so they fade identically), then the server-rendered reference
 * lines and marks (`chrome`) over it. `--strip` is the landing strip's width.
 */
export function FanPlot({
  stageRef,
  canvasRef,
  still,
  chrome,
  className,
  children,
  ...rest
}: {
  stageRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  /** Server-rendered still layers (the finished fan of the pinned seed). */
  still?: ReactNode;
  chrome: ReactNode;
  className?: string;
  children?: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div ref={stageRef} className={cn("group/fan relative", className)} {...rest}>
      <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,#000_28px,#000_calc(100%-28px),transparent)]">
        {still && <div className={cn("absolute inset-0", STILL_ONLY)}>{still}</div>}
        <canvas
          ref={canvasRef}
          aria-hidden
          data-print="hide"
          className="absolute inset-0 size-full opacity-0 group-data-[ready]/fan:opacity-100"
        />
      </div>
      {chrome}
      {children}
    </div>
  );
}

/**
 * The hero's stage. The canvas draws the run (fan-view.ts); the chrome adds the $1 baseline and, once the run has
 * started, the point at $1 where every run leaves: ochre while pens are leaving it, ink at rest.
 *
 * At rest only (the medians are not known before), with a mouse or pen, or a tap on touch (kept until the next tap,
 * a tap elsewhere or Escape; `touch-pan-y`; never keyboard, the full tool is in the "How the fan works" section): a
 * rule at the whole year under the pointer, the drawn run nearest the pointer at 1px and 0.9 (none left of year 2,
 * where every run meets), and one line at the top left of the plot. It clears on leave. The canvas is aria-hidden
 * and the stage is not focusable; the figure's hidden description serves screen readers.
 */
export function MonteCarloStage({ chrome, still, bar, className }: { chrome: ReactNode; still?: ReactNode; bar: BarPinned; className?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useFanView(stage, canvas, { highlight: { width: 1, alpha: 0.9 }, rug: true });
  const { phase, sim } = useFanState();
  const hydrated = useHydrated();
  const atRest = phase === "rest";
  /** The pointer, in px within the stage; null when not hovering. */
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [median, setMedian] = useState(1);

  const read = () => {
    const v = view.current;
    const p = pointer.current;
    const store = fanStore();
    if (!v || !p || store.phase !== "rest" || !store.medians) {
      setYear(null);
      v?.setOverlay({ year: null, slot: -1, dot: false });
      return;
    }
    const y = clamp(Math.round((p.x / Math.max(1, v.plotWidth)) * RUN_YEARS), 0, RUN_YEARS);
    setYear(y);
    setMedian(store.medians[y]);
    v.setOverlay({ year: y, slot: nearestSlot(store, y, v.valueAt(p.y)), dot: false });
  };
  // A new run, or the end of one, changes what can be read.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `read` reads refs only
  useEffect(() => read(), [atRest, sim]);

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    // Over the density bar: the bar reads, the fan does not.
    pointer.current = x > (view.current?.plotWidth ?? Infinity) ? null : { x, y: e.clientY - box.top };
    read();
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" || e.pointerType === "pen") point(e);
  };
  const onLeave = () => {
    pointer.current = null;
    read();
  };
  const tap = useTap(point);
  useDismiss(year !== null, stage, onLeave);

  return (
    <FanPlot
      stageRef={stage}
      canvasRef={canvas}
      still={still}
      chrome={chrome}
      onPointerMove={onMove}
      onPointerLeave={(e) => {
        if (e.pointerType !== "touch") onLeave();
      }}
      onPointerDown={tap.onPointerDown}
      onPointerUp={tap.onPointerUp}
      onPointerCancel={tap.onPointerCancel}
      className={cn("touch-pan-y [--strip:16px] sm:[--strip:22px]", className)}
    >
      {hydrated && phase !== "idle" && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute left-0 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[opacity,background-color] duration-200 starting:opacity-0 motion-reduce:transition-none",
            atRest ? "bg-foreground" : "bg-series-3",
          )}
          style={{ top: `${yPercent(1)}%` }}
        />
      )}
      <p aria-hidden className={cn("pointer-events-none absolute top-0 left-0 h-5 type-caption text-muted-foreground tabular", HALO)}>
        {year === null ? null : year === 0 ? "Every run starts at $1.00." : `After ${year} ${year === 1 ? "year" : "years"}: the middle of 10,000 runs is at ${dollars(median)}.`}
      </p>
      <FanDensityBar view={view} pinned={bar} />
    </FanPlot>
  );
}
