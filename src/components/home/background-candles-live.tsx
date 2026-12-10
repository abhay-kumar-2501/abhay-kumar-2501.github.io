"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pause, Play } from "@phosphor-icons/react";
import { scaleLinear } from "@visx/scale";
import { Bar, Line } from "@visx/shape";
import { interpolateNumber } from "@visx/vendor/d3-interpolate";

import { useInView } from "@/components/charts/use-in-view";
import { useReducedMotion } from "@/components/charts/use-reduced-motion";
import { Button } from "@/components/ui/button";
import { IconTooltip } from "@/components/ui/tooltip";
import { candleSource, type KeyedCandle } from "@/lib/keyed-candles";
import { cn } from "@/lib/utils";

import { isFanOnScreen, onFanOnScreen } from "./ambient";
import { INDEX } from "./fan-geometry";

/**
 * The background candles behind Home's Contact section (src/lib/keyed-candles.ts): one real calendar year of the
 * index per candle, in an order set by a generator keyed with a sentence of facts from the site.
 *
 * - visx SVG in a 1280 x 100 box anchored to the section's right edge, its height stretched to the layer (x is 1:1
 *   with CSS px). Slot 16px, body 9px, wick 1px. Up `--primary`, down `--data-negative`; finished candles at
 *   `--candle-alpha`, the forming one at `--candle-alpha-live` (it eases to the finished alpha as it settles).
 * - The first window (candles 0 to 81, finished) is computed from the generator's state during prerender and again
 *   during hydration, so the server HTML is the still frame (no JS, reduced motion, before the clock starts) and the
 *   client continues from candle 82 with no change on screen.
 * - Motion: a candle every 3 seconds; the forming candle steps through its year's 12 months, one every 250ms, each
 *   eased over 200ms; the whole row drifts left one slot per candle at constant speed (about 5px a second). The y
 *   domain follows the window's lowest and highest log level plus 12%, eased with a 1.5s time constant. One
 *   requestAnimationFrame loop writes two group transforms and the forming candle's attributes; React re-renders
 *   once per finished candle. It runs only while the layer is on screen, the tab is visible, the fan is off screen
 *   (ambient.ts), it is not paused and motion is allowed; otherwise no frame callback is pending. The clock adds
 *   min(dt, 100ms), so it resumes at the same month of the same candle.
 * - Memory is constant: the window keeps 82 finished candles and the forming one.
 */

const VIEW_W = 1280;
const VIEW_H = 100;
const SLOT = 16;
const BODY = 9;
const KEEP = VIEW_W / SLOT + 2;
const CANDLE_MS = 3000;
const MONTH_MS = 250;
const TWEEN_MS = 200;
const PAD = 0.12;
const TAU_MS = 1500;
/** Fallback layer height for the server render (only the minimum body height depends on it). */
const SERVER_H = 200;
/** The text column and the mask's ramp from 1024px (34rem + 96px); the candles left of the ramp's middle are hidden. */
const HIDDEN_LG = 544 + 48;
/** How many finished candles show in a layer this wide. */
const visibleCount = (width: number) =>
  Math.ceil((window.matchMedia("(min-width: 1024px)").matches ? width - HIDDEN_LG : width) / SLOT) + 1;
/** The server's guess: the 1200px container at desktop width. */
const SERVER_VISIBLE = Math.ceil((1200 - HIDDEN_LG) / SLOT) + 1;

type Placed = { n: number; c: KeyedCandle; level: number };
type Domain = { lo: number; hi: number };

/** The first window and the generator, positioned to continue at candle KEEP. */
function start(state: readonly number[]) {
  const source = candleSource(INDEX, state);
  const placed: Placed[] = [];
  let level = 0;
  for (let n = 0; n < KEEP; n++) {
    const c = source.next();
    placed.push({ n, c, level });
    level += Math.log(c.close);
  }
  const forming: Placed = { n: KEEP, c: source.next(), level };
  return { source, placed, forming };
}

/**
 * The y domain of the candles that can be seen: the last `visible` finished ones and the forming one (the rest sit
 * under the mask's zero zone or past the left edge).
 */
function targetDomain(placed: readonly Placed[], forming: Placed, visible: number): Domain {
  let lo = forming.level;
  let hi = forming.level;
  for (let i = Math.max(0, placed.length - visible); i < placed.length; i++) {
    const p = placed[i];
    lo = Math.min(lo, p.level + Math.log(p.c.low));
    hi = Math.max(hi, p.level + Math.log(p.c.high));
  }
  const pad = (hi - lo) * PAD;
  return { lo: lo - pad, hi: hi + pad };
}

/** Group transform mapping log level to the box: y = VIEW_H at lo, 0 at hi. */
function yTransform({ lo, hi }: Domain) {
  const y = scaleLinear<number>({ domain: [lo, hi], range: [VIEW_H, 0] });
  const k = y(0) - y(1);
  return { k, transform: `matrix(1 0 0 ${-k} 0 ${y(0)})` };
}

/** x of candle n in the row group (the row's translate supplies the drift). */
const xOf = (n: number) => (n - KEEP) * SLOT;
/** The row's translate after `k + frac` candles: the forming candle's slot centre ends 8px inside the right edge. */
const rowShift = (steps: number) => `translate(${VIEW_W - SLOT / 2 - steps * SLOT} 0)`;

const ease = (t: number) => 1 - (1 - t) ** 3;

function CandleMarks({ p, minBody }: { p: Placed; minBody: number }) {
  const { c, level } = p;
  const close = level + Math.log(c.close);
  const top = Math.max(level, close);
  const height = Math.max(minBody, Math.abs(close - level));
  const fill = c.up ? "var(--primary)" : "var(--data-negative)";
  return (
    <g data-year={c.year} data-n={p.n} style={{ opacity: "var(--candle-alpha)" }}>
      <Line
        from={{ x: xOf(p.n), y: level + Math.log(c.low) }}
        to={{ x: xOf(p.n), y: level + Math.log(c.high) }}
        stroke={fill}
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
      <Bar x={xOf(p.n) - BODY / 2} y={top - height} width={BODY} height={height} fill={fill} />
    </g>
  );
}

type Snapshot = { placed: Placed[]; forming: Placed; domain: Domain; t: number; height: number; visible: number };

export function BackgroundCandlesLayer({ state }: { state: readonly number[] }) {
  const layer = useRef<HTMLDivElement>(null);
  const row = useRef<SVGGElement>(null);
  const scale = useRef<SVGGElement>(null);
  const formingRef = useRef<SVGGElement>(null);
  // The generator and the first window; the generator is advanced only by the frame loop below.
  const [initial] = useState(() => start(state));
  // What React renders; replaced once per finished candle (and never read by the frame loop).
  const [snap, setSnap] = useState<Snapshot>(() => ({
    placed: initial.placed,
    forming: initial.forming,
    domain: targetDomain(initial.placed, initial.forming, SERVER_VISIBLE),
    t: 0,
    height: SERVER_H,
    visible: SERVER_VISIBLE,
  }));
  /** The frame loop's own state: clock, window, eased domain, layer height. */
  const engine = useRef<(Snapshot & { last: number | null }) | null>(null);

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

  useLayoutEffect(() => {
    const el = layer.current;
    if (!el) return;
    engine.current ??= { ...snap, placed: snap.placed.slice(), domain: { ...snap.domain }, last: null };
    const ro = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      if (!engine.current) return;
      engine.current.height = box.height || SERVER_H;
      engine.current.visible = visibleCount(box.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the engine starts from the first snapshot only
  }, []);

  const running = inView && !hidden && !paused && !reduced && !fanOn;

  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    e.last = null;
    if (!running) return;
    let raf = 0;
    const frame = (now: number) => {
      const dt = e.last === null ? 0 : Math.min(100, now - e.last);
      e.last = now;
      e.t += dt;
      // Finished candles join the window (oldest dropped); React re-renders once.
      let finished = false;
      while (Math.floor(e.t / CANDLE_MS) > e.forming.n - KEEP) {
        const fin = e.forming;
        e.placed.push(fin);
        if (e.placed.length > KEEP) e.placed.shift();
        e.forming = { n: fin.n + 1, c: initial.source.next(), level: fin.level + Math.log(fin.c.close) };
        finished = true;
      }
      const k = e.forming.n - KEEP;
      const within = e.t - k * CANDLE_MS;

      // The y domain glides toward the window's range.
      const target = targetDomain(e.placed, e.forming, e.visible);
      const a = 1 - Math.exp(-dt / TAU_MS);
      e.domain.lo += (target.lo - e.domain.lo) * a;
      e.domain.hi += (target.hi - e.domain.hi) * a;
      const { k: ky, transform } = yTransform(e.domain);
      scale.current?.setAttribute("transform", transform);
      row.current?.setAttribute("transform", rowShift(k + within / CANDLE_MS));
      if (finished) setSnap({ placed: e.placed.slice(), forming: e.forming, domain: { ...e.domain }, t: e.t, height: e.height, visible: e.visible });

      // The forming candle: month j eased in from month j - 1.
      const g = formingRef.current;
      if (g && g.dataset.n === String(e.forming.n)) {
        const { c: fc, level } = e.forming;
        const j = Math.min(12, Math.floor(within / MONTH_MS) + 1);
        const v = interpolateNumber(fc.path[j - 1], fc.path[j])(ease(Math.min(1, (within - (j - 1) * MONTH_MS) / TWEEN_MS)));
        let hi = v;
        let lo = v;
        for (let m = 0; m < j; m++) {
          hi = Math.max(hi, fc.path[m]);
          lo = Math.min(lo, fc.path[m]);
        }
        const close = level + Math.log(v);
        const h = Math.max(VIEW_H / e.height / ky, Math.abs(close - level));
        const fill = v >= 1 ? "var(--primary)" : "var(--data-negative)";
        const [wick, body] = g.children as unknown as [SVGLineElement, SVGRectElement];
        wick.setAttribute("y1", String(level + Math.log(lo)));
        wick.setAttribute("y2", String(level + Math.log(hi)));
        wick.setAttribute("stroke", fill);
        body.setAttribute("y", String(Math.max(level, close) - h));
        body.setAttribute("height", String(h));
        body.setAttribute("fill", fill);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      e.last = null;
    };
  }, [running, initial]);

  const { placed, forming: f } = snap;
  const { k: ky, transform } = yTransform(snap.domain);
  const minBody = VIEW_H / snap.height / ky;
  const done = f.n - KEEP;
  const shift = rowShift(done + (snap.t - done * CANDLE_MS) / CANDLE_MS);

  // A candle that has just finished eases from the forming alpha to the finished one (600ms), so it never pops.
  useLayoutEffect(() => {
    const last = placed.at(-1);
    if (!last || last.n < KEEP || reduced) return;
    const el = scale.current?.querySelector<SVGGElement>(`[data-n="${last.n}"]`);
    if (!el || typeof el.animate !== "function") return;
    const cs = getComputedStyle(document.documentElement);
    const from = cs.getPropertyValue("--candle-alpha-live").trim();
    const to = cs.getPropertyValue("--candle-alpha").trim();
    if (from && to) el.animate([{ opacity: from }, { opacity: to }], { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [placed, reduced]);

  return (
    <>
      <div
        ref={layer}
        aria-hidden
        data-print="hide"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[112px] overflow-hidden lg:top-0 lg:h-auto",
          "[mask-image:linear-gradient(to_bottom,transparent,#000_28px,#000_calc(100%-28px),transparent)]",
          "lg:[mask-composite:intersect] lg:[mask-image:linear-gradient(to_right,transparent_34rem,#000_calc(34rem+96px)),linear-gradient(to_bottom,transparent,#000_28px,#000_calc(100%-28px),transparent)]",
        )}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          className="absolute top-0 right-0 h-full"
          style={{ width: VIEW_W }}
        >
          <g ref={row} transform={shift}>
            <g ref={scale} transform={transform}>
              {placed.map((p) => (
                <CandleMarks key={p.n} p={p} minBody={minBody} />
              ))}
              <g key={f.n} ref={formingRef} data-n={f.n} style={{ opacity: "var(--candle-alpha-live)" }}>
                <Line from={{ x: xOf(f.n), y: f.level }} to={{ x: xOf(f.n), y: f.level }} stroke="var(--primary)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                <Bar x={xOf(f.n) - BODY / 2} y={f.level - minBody} width={BODY} height={minBody} fill="var(--primary)" />
              </g>
            </g>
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
