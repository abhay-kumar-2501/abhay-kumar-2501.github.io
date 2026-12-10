"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "@phosphor-icons/react";
import { Bar, Line } from "@visx/shape";
import { interpolateNumber } from "@visx/vendor/d3-interpolate";
import { clamp } from "es-toolkit";
import { useResizeObserver } from "usehooks-ts";

import { useInView } from "@/components/charts/use-in-view";
import { useReducedMotion } from "@/components/charts/use-reduced-motion";
import { Button } from "@/components/ui/button";
import { IconTooltip } from "@/components/ui/tooltip";
import type { CandleDatum } from "@/lib/match-candles";
import { cn } from "@/lib/utils";

import { isFanOnScreen, onFanOnScreen } from "./ambient";

/**
 * The candles under Home's Contact section: a decorative band (aria-hidden, never focusable) that draws any list of
 * candles like a heart monitor. `items` is the cycle, oldest first; a null is an empty slot (a slightly wider gap).
 *
 * - Layout: 208px tall. From 1024px it sits in the section's grid columns 8 to 12, level with the heading, beside the
 *   text and links (which keep to columns 1 to 6); below that it spans the column under the links. Slots of 16px
 *   anchored to the band's right edge, as many as fit; bodies 10px, hairline wicks (1px at any scale). The right end
 *   fades out over the rules' 6rem (`--rule-fade`). Up (close above open) `--primary`, down `--data-negative`, flat a
 *   hairline body in `--data-neutral`; finished candles at `--candle-alpha`, the one forming at `--candle-alpha-live`,
 *   settling over the fan's 600ms ease-out.
 * - Scale: the y domain fits the visible candles (plus the one forming) with padding, and eases to each new window as
 *   the sweep moves. The candles are drawn once in fixed base units (BASE per unit of price); the domain is a
 *   transform on their group, written straight to the DOM each frame, so no candle re-renders while it eases.
 * - Still (server HTML, reduced motion): the latest items, newest at the right.
 * - Sweep: a cursor moves left to right one slot every 1.6s and draws the next item there, stepping through its
 *   `path`, so it overwrites what was in the slot; at the right edge it wraps to the left. Two slots ahead of it stay
 *   empty, the candle entering that gap fading out over one step: a calm sweep, never a jump or a clear. The cycle
 *   is longer than the band has slots, so the item drawn into a slot is always a different one from the item it
 *   replaces (slot k is overwritten after exactly `slots` steps, and `slots` < cycle length). After the last item it
 *   starts again at the first.
 * - Hover (mouse and pen only; Tailwind's hover variant applies only where the device can hover): a candle grows to
 *   1.16 from its own centre over 160ms, cubic-bezier(0.22, 1, 0.36, 1), and back over 200ms; no brightening, no
 *   text. Only the candles' own hit boxes take the pointer; the band itself is pointer-events none, so it never
 *   blocks text, links or scrolling. Reduced motion: no growth.
 * - It runs only while the band is on screen, the tab is visible, the fan is off screen (ambient.ts), it is not
 *   paused and motion is allowed; otherwise no frame callback is pending.
 */

const SLOT = 22;
const BODY = 14;
const BAND_H = 208;
const PAD_Y = 16;
/** Base units per unit of price; the group's transform maps them to pixels. */
const BASE = 10;
/** The smallest price range a window shows, so a calm stretch does not blow up into tall candles. */
const MIN_RANGE = 8;
/** Time constant of the domain's ease, ms. */
const EASE_MS = 260;
const by = (v: number) => -v * BASE;
const STEP_MS = 1600;
const GAP = 2;
const ease = (t: number) => 1 - (1 - t) ** 3;

type Sweep = {
  /** Item index shown in each slot, or -1. */
  slots: number[];
  /** The slot being drawn and the item drawn there; cursor -1 before the sweep starts. */
  cursor: number;
  next: number;
};

/** The still window: the latest `n` items, newest in the last slot. */
const still = (n: number, len: number): Sweep => ({
  slots: Array.from({ length: n }, (_, k) => (len - n + k >= 0 ? len - n + k : -1)),
  cursor: -1,
  next: 0,
});

/** The visible window's price range, padded: the items in the slots and the one forming. */
function windowOf(sweep: Sweep, items: readonly (CandleDatum | null)[]): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  const take = (d: CandleDatum | null | undefined) => {
    if (!d) return;
    lo = Math.min(lo, d.low);
    hi = Math.max(hi, d.high);
  };
  for (const i of sweep.slots) if (i >= 0) take(items[i]);
  if (sweep.cursor >= 0) take(items[sweep.next]);
  if (!Number.isFinite(lo)) return [0, MIN_RANGE];
  const mid = (lo + hi) / 2;
  const half = Math.max(hi - lo, MIN_RANGE) / 2;
  const pad = Math.max(0.5, half * 0.1);
  return [mid - half - pad, mid + half + pad];
}

/** The group transform that maps base units onto the band for the domain [lo, hi]. */
function transformOf([lo, hi]: readonly [number, number]) {
  const k = (BAND_H - 2 * PAD_Y) / ((hi - lo) * BASE);
  return `matrix(1 0 0 ${k} 0 ${PAD_Y + k * hi * BASE})`;
}

function colourOf(open: number, close: number) {
  if (close > open) return "var(--primary)";
  if (close < open) return "var(--data-negative)";
  return "var(--data-neutral)";
}

const GROW = cn(
  "[transform-box:fill-box] origin-center transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
  "hover:scale-[1.16] hover:duration-160 motion-reduce:hover:scale-100",
);

function CandleMarks({ d, x }: { d: CandleDatum; x: number }) {
  const top = by(Math.max(d.open, d.close));
  const height = Math.max(1, Math.abs(by(d.open) - by(d.close)));
  const fill = colourOf(d.open, d.close);
  return (
    <g className={GROW}>
      {/* The hit box: the candle's own extent plus a little, so only a visible candle reacts. */}
      <Bar
        x={x - BODY / 2 - 3}
        y={by(d.high) - 4}
        width={BODY + 6}
        height={by(d.low) - by(d.high) + 8}
        fill="transparent"
        className="pointer-events-auto"
      />
      <Line from={{ x, y: by(d.low) }} to={{ x, y: by(d.high) }} stroke={fill} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <Bar x={x - BODY / 2} y={top} width={BODY} height={height} fill={fill} />
    </g>
  );
}

export function BackgroundCandlesLayer({ items }: { items: readonly (CandleDatum | null)[] }) {
  const layer = useRef<HTMLDivElement>(null);
  const forming = useRef<SVGGElement>(null);
  const plot = useRef<SVGGElement>(null);
  const len = items.length;

  // Slots: the server renders the latest items for the widest container (right-anchored, overflow hidden); the
  // client keeps as many as fit, the same items in the same places.
  const { width = 0 } = useResizeObserver({ ref: layer as React.RefObject<HTMLElement>, box: "border-box" });
  const MAX = Math.min(len - 1, Math.ceil(1200 / SLOT));
  // The server and first render: the band's widest case from 1024px (columns 8 to 12 of the 1200px container).
  const FIRST = Math.min(MAX, 28);
  const fit = width ? clamp(Math.floor(width / SLOT), 1, MAX) : FIRST;
  const [sweep, setSweep] = useState<Sweep>(() => still(FIRST, len));
  const [firstTransform] = useState(() => transformOf(windowOf(still(FIRST, len), items)));
  const n = sweep.slots.length;
  const svgW = MAX * SLOT;
  const xOf = (k: number) => svgW - (n - k - 0.5) * SLOT;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the slot count follows the measured width
    setSweep((s) => (s.slots.length === fit ? s : still(fit, len)));
  }, [fit, len]);

  const inView = useInView(layer, { margin: "0px" });
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [fanOn, setFanOn] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with the fan and the tab after hydration
    setFanOn(isFanOnScreen());
    setHidden(document.visibilityState === "hidden");
    const offFan = onFanOnScreen(() => setFanOn(isFanOnScreen()));
    const onVis = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => {
      offFan();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reduced motion shows the latest window, still
    if (reduced) setSweep((s) => (s.cursor === -1 ? s : still(s.slots.length, len)));
  }, [reduced, len]);

  const running = inView && !hidden && !paused && !reduced && !fanOn && width > 0;

  // The domain: `target` follows the window; `shown` eases to it in the frame loop while the sweep runs, and jumps to
  // it otherwise (a new width, reduced motion, paused).
  const domain = useRef({ shown: windowOf(still(FIRST, len), items), target: windowOf(still(FIRST, len), items) });
  useEffect(() => {
    const dm = domain.current;
    dm.target = windowOf(sweep, items);
    if (!running) {
      dm.shown = dm.target;
      plot.current?.setAttribute("transform", transformOf(dm.shown));
    }
  }, [sweep, items, running]);

  const clock = useRef({ t: 0, last: null as number | null });
  useEffect(() => {
    if (!running) return;
    const c = clock.current;
    c.last = null;
    let raf = 0;
    const frame = (now: number) => {
      const dt = c.last === null ? 0 : Math.min(100, now - c.last);
      c.last = now;
      c.t += dt;
      const dm = domain.current;
      if (dm.shown[0] !== dm.target[0] || dm.shown[1] !== dm.target[1]) {
        const a = 1 - Math.exp(-dt / EASE_MS);
        const step = (s: number, t: number) => (Math.abs(t - s) < 0.01 ? t : s + (t - s) * a);
        dm.shown = [step(dm.shown[0], dm.target[0]), step(dm.shown[1], dm.target[1])];
        plot.current?.setAttribute("transform", transformOf(dm.shown));
      }
      if (c.t >= STEP_MS) {
        c.t -= STEP_MS;
        setSweep((s) => {
          const slots = s.slots.slice();
          // The first step starts the cycle at its first item, so even the first pass draws new candles.
          if (s.cursor === -1) return { slots, cursor: 0, next: 0 };
          slots[s.cursor] = s.next;
          return { slots, cursor: (s.cursor + 1) % slots.length, next: (s.next + 1) % len };
        });
      }
      // The forming candle steps through its path.
      const g = forming.current;
      const d = g ? items[Number(g.dataset.i)] : null;
      if (g && d) {
        const path = d.path?.length ? d.path : [d.open, d.close];
        const segs = Math.max(1, path.length - 1);
        const p = Math.min(1, c.t / (STEP_MS * 0.75));
        const j = Math.min(segs - 1, Math.floor(p * segs));
        const v = interpolateNumber(path[j], path[Math.min(path.length - 1, j + 1)])(ease(clamp(p * segs - j, 0, 1)));
        let top = v;
        let bottom = v;
        for (let i = 0; i <= j; i++) {
          top = Math.max(top, path[i]);
          bottom = Math.min(bottom, path[i]);
        }
        const fill = colourOf(d.open, v);
        const [wick, body] = g.children as unknown as [SVGLineElement, SVGRectElement];
        wick.setAttribute("y1", String(by(bottom)));
        wick.setAttribute("y2", String(by(top)));
        wick.setAttribute("stroke", fill);
        body.setAttribute("y", String(Math.min(by(d.open), by(v))));
        body.setAttribute("height", String(Math.max(1, Math.abs(by(d.open) - by(v)))));
        body.setAttribute("fill", fill);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      c.last = null;
    };
    // `items` is stable for the page's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, len]);

  const inGap = (k: number) => {
    if (sweep.cursor < 0) return false;
    const ahead = (k - sweep.cursor + n) % n;
    return ahead >= 1 && ahead <= GAP;
  };

  return (
    <>
      <div
        ref={layer}
        aria-hidden
        data-print="hide"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[208px] overflow-hidden",
          "[mask-image:linear-gradient(to_right,#000_calc(100%-var(--rule-fade,6rem)),transparent)]",
          // From 1024px: grid columns 8 to 12 (seven 1/12 columns less their share of the 11 gaps, plus 7 gaps).
          "lg:top-0 lg:bottom-auto lg:left-[calc((100%-264px)*7/12+168px)]",
        )}
      >
        <svg width={svgW} height={BAND_H} className="absolute top-0 right-0 overflow-visible">
          <g ref={plot} transform={firstTransform}>
            {sweep.slots.map((i, k) => {
              const x = xOf(k);
              if (k === sweep.cursor) {
                const d = items[sweep.next];
                if (!d) return null;
                return (
                  <g key={`f-${k}-${sweep.next}`} ref={forming} data-i={sweep.next} style={{ opacity: "var(--candle-alpha-live)" }}>
                    <Line
                      from={{ x, y: by(d.open) }}
                      to={{ x, y: by(d.open) }}
                      stroke={colourOf(d.open, d.open)}
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                    />
                    <Bar x={x - BODY / 2} y={by(d.open)} width={BODY} height={1} fill={colourOf(d.open, d.open)} />
                  </g>
                );
              }
              const d = i >= 0 ? items[i] : null;
              if (!d) return null;
              return (
                <g
                  key={`${k}-${i}`}
                  style={{
                    opacity: inGap(k) ? 0 : "var(--candle-alpha)",
                    transition: inGap(k) ? `opacity ${STEP_MS}ms ease-in` : "opacity 600ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  <CandleMarks d={d} x={x} />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      {!reduced && (
        <IconTooltip label={paused ? "Resume the candles" : "Pause the candles"}>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={paused ? "Resume the candles" : "Pause the candles"}
            data-print="hide"
            className="-my-2 text-subtle"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </Button>
        </IconTooltip>
      )}
    </>
  );
}
