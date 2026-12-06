"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HoverPoint } from "liveline";

import { LiveLine } from "@/components/charts/live-line";
import { clockPoint, LivelineClock, PAUSE_EASE_SECONDS } from "@/components/charts/liveline-clock";
import { useChartColors } from "@/components/charts/use-chart-colors";
import { useInView } from "@/components/charts/use-in-view";
import { useReducedMotion } from "@/components/charts/use-reduced-motion";
import { MINUS } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/**
 * LivePriceChart: the Agents "market playground" price chart (an illustrative toy simulation). Genuinely live
 * data, Liveline's home turf: two series, "Market price" and "Hidden value", arriving one round at a time.
 *
 * Props API (the simulation is ported elsewhere and only feeds this):
 *   rounds    every round so far, oldest first: { round, price, hiddenValue, rules? }. Append to grow the
 *             chart; pass a shorter array or one starting at a different round to reset it (or bump `resetKey`).
 *   playing   true while the simulation auto-plays. false freezes the chart (Liveline's own pause ease);
 *             true again resumes exactly where it stopped (no "catch-up" scroll, see liveline-clock.ts).
 *   roundSeconds  nominal seconds per round while playing (default 1.7, the old 1150 ms tween + 520 ms rest).
 *             Rounds are placed at their arrival time while playing; a round added while paused (Run round)
 *             gets the next slot and the chart animates one step to it, then stops again.
 *   windowRounds  rounds in view (default 24).
 *
 *   <LivePriceChart rounds={hist} playing={auto} />
 *
 * What Liveline cannot express is left out rather than faked: there are no vertical markers, so rules-version
 * switches are not drawn (the read-out names the rules in force for the round under the pointer); there is no
 * dashed series style, so the hidden value is told apart by colour, its tip label and the read-out; and the
 * time axis carries no labels (its ticks fall between rounds, so a round number there would be misplaced).
 * Read-outs snap to whole rounds (Liveline's own tooltip interpolates between rounds, so it is off).
 */

export type MarketRound = {
  round: number;
  price: number;
  hiddenValue: number;
  rules?: string;
};

export type LivePriceChartProps = {
  rounds: readonly MarketRound[];
  playing: boolean;
  roundSeconds?: number;
  windowRounds?: number;
  height?: number;
  resetKey?: string | number;
  ariaLabel?: string;
  className?: string;
};

const blank = () => "";

type Slot = { round: number; t: number };
type SlotState = { slots: Slot[]; key: string | number | undefined; first: number | undefined; len: number; generation: number };
const fmt = (v: number) => (v < 0 ? `${MINUS}${Math.abs(v).toFixed(2)}` : v.toFixed(2));

export function LivePriceChart({
  rounds,
  playing,
  roundSeconds = 1.7,
  windowRounds = 24,
  height = 260,
  resetKey,
  ariaLabel = "Toy market: market price and hidden value, round by round",
  className,
}: LivePriceChartProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef);
  const { colors } = useChartColors();

  const [clock] = useState(() => new LivelineClock());

  /* --------- slots: a virtual time for each round (seconds of running clock) */
  const firstRound = rounds[0]?.round;
  const [slotState, setSlotState] = useState<SlotState>({ slots: [], key: resetKey, first: firstRound, len: 0, generation: 0 });
  const [caughtUp, setCaughtUp] = useState(true);

  // Derived during render (no effect cascade): reset on a new history, extend on new rounds.
  let current = slotState;
  const isReset = slotState.key !== resetKey || slotState.first !== firstRound || rounds.length < slotState.len;
  if (isReset || rounds.length > slotState.len) {
    const slots = isReset ? [] : slotState.slots.slice();
    const e = isReset ? 0 : clock.e; // a reset seeks the clock to 0 (layout effect below)
    if (slots.length === 0) {
      // Initial history: spread backwards from now at the nominal spacing.
      rounds.forEach((r, i) => slots.push({ round: r.round, t: e - (rounds.length - 1 - i) * roundSeconds }));
    } else {
      for (let i = slots.length; i < rounds.length; i++) {
        const lastT = slots[slots.length - 1].t;
        // Playing: at arrival time. Paused (a manual step): the next nominal slot, at most one step ahead.
        const t = playing ? Math.max(e, lastT + 0.05) : Math.max(lastT + roundSeconds, e + 0.05);
        slots.push({ round: rounds[i].round, t: Math.min(t, Math.max(e, lastT) + roundSeconds) });
      }
      if (!playing && slots[slots.length - 1].t > e && caughtUp) setCaughtUp(false);
    }
    current = { slots, key: resetKey, first: firstRound, len: rounds.length, generation: slotState.generation + (isReset ? 1 : 0) };
    setSlotState(current);
  }
  const { slots, generation } = current;

  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    clock.setReducedMotion(reduced);
  }, [reduced, clock]);
  useLayoutEffect(() => {
    clock.seek(0);
  }, [generation, clock]);

  /* --------- clock mirrors Liveline's mount and pause */
  const clockPaused = !playing && caughtUp;
  const mounted = inView;
  useLayoutEffect(() => {
    if (mounted) clock.mount(clockPaused);
    else clock.unmount();
    clock.setPaused(clockPaused);
    // Only on (re)mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, generation, clock]);
  useLayoutEffect(() => {
    clock.setPaused(clockPaused);
  }, [clockPaused, clock]);

  // A manual step: run the clock until the new round's slot is reached, then pause again.
  useEffect(() => {
    if (caughtUp || playing) return;
    let raf = 0;
    const tick = () => {
      const last = slots[slots.length - 1];
      if (!last || clock.e >= last.t - PAUSE_EASE_SECONDS) {
        setCaughtUp(true);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [caughtUp, playing, clock, slots]);

  /* --------- series */
  const series = useMemo(() => {
    const n = Math.min(slots.length, rounds.length);
    const price = [];
    const hidden = [];
    for (let i = 0; i < n; i++) {
      price.push(clockPoint(clock, slots[i].t, rounds[i].price));
      hidden.push(clockPoint(clock, slots[i].t, rounds[i].hiddenValue));
    }
    const last = rounds[n - 1];
    return [
      { id: "hidden", label: "Hidden value", color: "--data-neutral", data: hidden, value: last?.hiddenValue ?? 0 },
      { id: "price", label: "Market price", color: "--series-2", data: price, value: last?.price ?? 0 },
    ];
  }, [rounds, slots, clock]);

  /* --------- read-out */
  const [hoverRound, setHoverRound] = useState<number | null>(null);
  const onHover = useCallback(
    (p: HoverPoint | null) => {
      if (!p) return setHoverRound(null);
      const t = p.time - clock.anchor();
      let best = -1;
      let bestD = Infinity;
      for (let i = 0; i < slots.length; i++) {
        const d = Math.abs(slots[i].t - t);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      setHoverRound(best >= 0 ? best : null);
    },
    [clock, slots],
  );
  const shownIdx = hoverRound !== null && hoverRound < rounds.length ? hoverRound : rounds.length - 1;
  const shown = rounds[shownIdx];

  return (
    <div ref={rootRef} className={cn("flex flex-col", className)}>
      <div className="mb-2 flex min-h-6 flex-wrap items-baseline gap-x-4 gap-y-1 type-caption tabular-nums" aria-live="off">
        <span className="text-subtle">{shown ? `Round ${shown.round}` : " "}</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4" style={{ background: colors["--series-2"] }} />
          Market price <span className="font-semibold">{shown ? fmt(shown.price) : "—"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4" style={{ background: colors["--data-neutral"] }} />
          Hidden value <span className="font-semibold">{shown ? fmt(shown.hiddenValue) : "—"}</span>
        </span>
        {shown ? (
          <span className="text-muted-foreground">
            Mispricing {Math.abs(shown.price - shown.hiddenValue).toFixed(2)}
            {shown.rules ? `, rules ${shown.rules}` : ""}
          </span>
        ) : null}
      </div>
      <LiveLine
        active={mounted}
        instanceKey={generation}
        height={height}
        ariaLabel={ariaLabel}
        description={
          shown ? (
            <p>
              Round {shown.round}: market price {fmt(shown.price)}, hidden value {fmt(shown.hiddenValue)}.
            </p>
          ) : null
        }
        window={windowRounds * roundSeconds}
        paused={clockPaused}
        series={series}
        formatValue={(v) => v.toFixed(1)}
        formatTime={blank}
        onHover={onHover}
        padding={{ top: 14, right: 54, bottom: 14, left: 4 }}
        emptyText="Run a round to start"
      />
    </div>
  );
}
