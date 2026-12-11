"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Pause, Play } from "@phosphor-icons/react";
import { clamp } from "es-toolkit";

import { Button } from "@/components/ui/button";
import { IconTooltip } from "@/components/ui/tooltip";
import { RUN_YEARS } from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { FanDensityBar } from "./fan-density-bar";
import { fanStore } from "./fan-store";
import { FanStill } from "./fan-still";
import { useDismiss, useTap } from "./use-tap";
import { dollars, nearestSlot, quantileAt, useFanState, useFanView, useHydrated } from "./use-fan-view";

/** A 3px halo in the page colour behind chart text. */
const HALO = "[-webkit-text-stroke:6px_var(--background)] [paint-order:stroke_fill]";

/**
 * The fan's plot box, shared by the hero and the explorer: the canvas (and, for the hero, the still frame under it)
 * inside a wrapper whose top and bottom 28px fade out (one CSS mask for both, so they fade identically), then the
 * server-rendered reference lines and marks (`chrome`) over it. `--strip` is the landing strip's width.
 */
export function FanPlot({
  stageRef,
  canvasRef,
  still,
  underlay,
  chrome,
  className,
  children,
  ...rest
}: {
  stageRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  still?: boolean;
  /** Server-rendered layer under the runs (the hero's density underlay), inside the same top and bottom fade. */
  underlay?: ReactNode;
  chrome: ReactNode;
  className?: string;
  children?: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div ref={stageRef} className={cn("group/fan relative", className)} {...rest}>
      <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,#000_28px,#000_calc(100%-28px),transparent)]">
        {underlay}
        {still && <FanStill />}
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
 * The hero's stage. At rest it shows the fan and its chrome. With a mouse or pen, or a tap on touch (kept until the
 * next tap, a tap elsewhere or Escape; `touch-pan-y`; never keyboard, the full tool is in the "How the fan works"
 * section): a rule at the whole year under the pointer, the stored run nearest the
 * pointer at 1px and 0.9 (none left of year 2, where every run meets), and one line at the top left of the plot.
 * It clears on leave. No click action, no cursor change. The canvas is aria-hidden and the stage is not focusable;
 * the figure's hidden description serves screen readers.
 */
export function MonteCarloStage({
  chrome,
  underlay,
  medians,
  className,
}: {
  chrome: ReactNode;
  underlay?: ReactNode;
  /** The median at each whole year (0 to 20) the reading states, so it matches the drawn median; else the stored runs'. */
  medians?: readonly number[];
  className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useFanView(stage, canvas, { width: 1, alpha: 0.9 });
  const { version } = useFanState();
  /** The pointer, in px within the stage; null when not hovering. */
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [median, setMedian] = useState(1);

  const read = () => {
    const v = view.current;
    const p = pointer.current;
    if (!v || !p) {
      setYear(null);
      v?.setOverlay({ year: null, slot: -1, dot: false });
      return;
    }
    const store = fanStore();
    const y = clamp(Math.round((p.x / Math.max(1, v.plotWidth)) * RUN_YEARS), 0, RUN_YEARS);
    const slot = nearestSlot(store, y, v.valueAt(p.y));
    setYear(y);
    setMedian(medians ? medians[y] : quantileAt(store, y, 0.5));
    v.setOverlay({ year: y, slot, dot: false });
  };
  // A landing changes the stored runs: re-read while hovering.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `read` reads refs only
  useEffect(() => read(), [version]);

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
      still
      underlay={underlay}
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
      <p aria-hidden className={cn("pointer-events-none absolute top-0 left-0 h-5 type-caption text-muted-foreground tabular", HALO)}>
        {year === null ? null : year === 0 ? "Every run starts at $1.00." : `After ${year} ${year === 1 ? "year" : "years"}: the middle of 10,000 runs is at ${dollars(median)}.`}
      </p>
      <FanDensityBar view={view} />
    </FanPlot>
  );
}

/**
 * Pause and resume the fan (WCAG 2.2.2): a ghost icon button, 16px Phosphor Pause / Play in `text-subtle`, with the
 * label as tooltip. Not rendered under reduced motion (nothing moves). It pauses the one shared clock.
 */
export function FanPauseButton({ className }: { className?: string }) {
  const { paused, reduced } = useFanState();
  const hydrated = useHydrated();
  if (hydrated && reduced) return null;
  const label = paused ? "Resume the simulation" : "Pause the simulation";
  return (
    <IconTooltip label={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        data-print="hide"
        className={cn("text-subtle", className)}
        onClick={() => fanStore().setPaused(!paused)}
      >
        {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
      </Button>
    </IconTooltip>
  );
}
