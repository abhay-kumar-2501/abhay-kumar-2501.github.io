"use client";

import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "@/components/charts/motion-gate";
import { resolveCssColor } from "@/components/charts/use-chart-colors";
import { holdoutRows } from "@/lib/sentiment";

/**
 * The market waterfall behind the Home hero, the site's one ambient effect. Render it as the first child of a
 * `relative isolate` hero wrapper; it fills that wrapper's height and the full width of the viewport.
 *
 * What it draws: one thin price path per 14px of width. Each path is a random walk turned on its side: time runs
 * downward, and every step to the left or right is a daily move of the S&P 500 over the study's holdout (Jan 2024
 * to Jan 2026, `holdoutRows`, both buy and hold and the strategy), drawn at random with a fixed seed, demeaned so
 * the sheet falls straight, and smoothed with a 3-step moving average so a strand reads as falling water rather
 * than fibre. The walks spread with the square root of time, so the sheet is orderly at the lip and frays as it
 * falls. At the bottom of the first screen the paths meet 4 horizontal rules (the pool) whose ends fade out; each
 * arrival sends a small ripple along the rules, which settle flat.
 *
 * Motion: once per browser session (`sessionStorage["ak-waterfall-played"]`), on the first load of Home. Heads
 * fall over about 3.4s, leave the lip over about 2.6s, ripples decay over about 2.5s; then requestAnimationFrame
 * is never called again. Later visits, viewports below 768px and reduced motion draw the settled frame at once.
 * The run pauses while the tab is hidden or the hero is off screen; unmounting cancels it. Each frame strokes
 * only the new piece of each path and redraws only the pool band.
 *
 * Text stays clear: every `[data-quiet]` element in the hero is a quiet zone; strokes inside it (plus a 48px
 * feather) are drawn at 6% strength. Colour is `--waterfall` at `--waterfall-alpha` (falls back to
 * `--foreground` at 0.12 light, 0.09 dark). Redraws on the window "ak:theme" event, resize and fonts loading.
 *
 * No horizontal scroll: the layer is sized to `documentElement.clientWidth` (the viewport without a classic
 * scrollbar) and centred on the hero, so it never sticks out of the page. Hidden in print.
 *
 * Development only: `?still` draws the settled frame, `?bench` runs the whole animation synchronously at a
 * simulated 60fps; `window.__waterfall` holds { mode, frames, avgMs, maxMs, clock, done }.
 */

const SEED = 20280515;
const POOL_RULES = [0, 12, 26, 42];
const PATH_SPACING = 14;
const FALL_S = 3.4;
const STAGGER_S = 2.6;
const RIPPLE_S = 2.5;
const QUIET_PAD_WIDE = 12;
const QUIET_FEATHER = 48;
const QUIET_FLOOR = 0.06;
const PLAYED_KEY = "ak-waterfall-played";
const DEV = process.env.NODE_ENV !== "production";

type Path = { xs: Float32Array; ys: Float32Array; t0: number; drawn: number; alpha: number; arrived: boolean };
type Rect = { x0: number; y0: number; x1: number; y1: number };
type Ripple = { x: number; t: number; a: number };
type DevStats = { mode: string; frames: number; avgMs: number; maxMs: number; clock: number; done: boolean };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Daily log moves of the holdout series (both lines), demeaned. Resampled for texture; never shown as data. */
function dailyMoves(): Float32Array {
  const out: number[] = [];
  for (let i = 1; i < holdoutRows.length; i++) {
    const a = holdoutRows[i - 1];
    const b = holdoutRows[i];
    out.push(Math.log(b.buyHold / a.buyHold), Math.log(b.strategy / a.strategy));
  }
  const mean = out.reduce((s, v) => s + v, 0) / out.length;
  return Float32Array.from(out, (v) => v - mean);
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function hasPlayed() {
  try {
    return sessionStorage.getItem(PLAYED_KEY) === "1";
  } catch {
    return false;
  }
}

function markPlayed() {
  try {
    sessionStorage.setItem(PLAYED_KEY, "1");
  } catch {
    // Storage blocked: the run simply plays again next time.
  }
}

/** "#rrggbb" or "rgba(r, g, b, a)" to its rgb triple. */
function toRgb(c: string): [number, number, number] | null {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
  if (hex) return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16)];
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c);
  return rgb ? [+rgb[1], +rgb[2], +rgb[3]] : null;
}

export function Waterfall() {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const hero = layer?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!layer || !canvas || !hero || !ctx) return;

    const params = new URLSearchParams(location.search);
    const bench = DEV && params.has("bench");
    const still =
      prefersReducedMotion() ||
      window.matchMedia("(width < 48rem)").matches ||
      hasPlayed() ||
      (DEV && params.has("still"));
    const mode = bench ? "bench" : still ? "still" : "animate";
    const moves = dailyMoves();

    let W = 0;
    let H = 0;
    let poolTop = 0;
    let paths: Path[] = [];
    let quiet: Rect[] = [];
    let ripples: Ripple[] = [];
    let rgb: [number, number, number] = [30, 29, 26];
    let color = "rgb(30, 29, 26)";
    let clear = "rgba(30, 29, 26, 0)";
    let baseAlpha = 0.12;
    let clock = still ? Infinity : 0;
    let raf = 0;
    let last = 0;
    let visible = document.visibilityState === "visible";
    let inView = true;
    let done = still;
    const cost = { frames: 0, total: 0, max: 0 };
    const report = () => {
      if (!DEV) return;
      (window as unknown as { __waterfall?: DevStats }).__waterfall = {
        mode,
        frames: cost.frames,
        avgMs: cost.frames ? +(cost.total / cost.frames).toFixed(3) : 0,
        maxMs: +cost.max.toFixed(3),
        clock: +clock.toFixed(2),
        done,
      };
    };

    function readColors() {
      const cs = getComputedStyle(document.documentElement);
      const dark = document.documentElement.dataset.theme === "dark";
      const token = resolveCssColor(cs.getPropertyValue("--waterfall"));
      const alpha = parseFloat(cs.getPropertyValue("--waterfall-alpha"));
      const parsed = toRgb(token ?? resolveCssColor(cs.getPropertyValue("--foreground")) ?? "");
      if (parsed) rgb = parsed;
      baseAlpha = token && alpha > 0 ? alpha : dark ? 0.09 : 0.12;
      color = `rgb(${rgb.join(", ")})`;
      clear = `rgba(${rgb.join(", ")}, 0)`;
    }

    /** Full viewport width without a classic scrollbar, centred on the hero. */
    function fitLayer() {
      layer!.style.width = `${document.documentElement.clientWidth}px`;
    }

    function measureQuiet() {
      const box = layer!.getBoundingClientRect();
      const pad = W < 640 ? 4 : QUIET_PAD_WIDE;
      quiet = [];
      for (const el of hero!.querySelectorAll<HTMLElement>("[data-quiet]")) {
        const r = el.getBoundingClientRect();
        // Hidden at this breakpoint (display: none): no zone.
        if (r.width === 0 && r.height === 0) continue;
        quiet.push({
          x0: r.left - box.left - pad,
          y0: r.top - box.top - pad,
          x1: r.right - box.left + pad,
          y1: r.bottom - box.top + pad,
        });
      }
    }

    /** 1 in open water, QUIET_FLOOR behind text, feathered over QUIET_FEATHER px. */
    function mask(x: number, y: number) {
      let m = 1;
      const feather = W < 640 ? 20 : QUIET_FEATHER;
      for (const q of quiet) {
        const dx = Math.max(q.x0 - x, 0, x - q.x1);
        const dy = Math.max(q.y0 - y, 0, y - q.y1);
        const k = QUIET_FLOOR + (1 - QUIET_FLOOR) * smooth(0, feather, Math.hypot(dx, dy));
        if (k < m) m = k;
      }
      return m;
    }

    function build() {
      const rect = layer!.getBoundingClientRect();
      W = Math.max(1, Math.round(rect.width));
      H = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas!.width = Math.round(W * dpr);
      canvas!.height = Math.round(H * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      measureQuiet();

      poolTop = H - (W < 640 ? 64 : 92);
      const fallH = poolTop - 10;
      const rand = mulberry32(SEED);
      const n = Math.round(Math.min(180, Math.max(20, W / PATH_SPACING)));
      const steps = Math.max(30, Math.round(fallH / 7));
      // Sideways step = daily move x SLOPE x the step's own height, so the data sets the slope of a line, not its
      // pixel jitter: near vertical at the lip, rougher lower down (turbulence grows with the fall).
      const SLOPE = 45;
      // Broad bands of stronger and weaker flow across the lip, so the sheet is not a uniform texture.
      const ph1 = rand() * Math.PI * 2;
      const ph2 = rand() * Math.PI * 2;
      const band = (x: number) =>
        0.5 + 0.32 * Math.sin((x / W) * Math.PI * 2 * 2.3 + ph1) + 0.18 * Math.sin((x / W) * Math.PI * 2 * 5.1 + ph2);

      const raw = new Float32Array(steps);
      paths = [];
      for (let i = 0; i < n; i++) {
        // Lip positions: evenly spaced with jitter, so the sheet has no bald patches and no clumps.
        const x0 = ((i + 0.15 + rand() * 0.7) / n) * W * 1.08 - W * 0.04;
        const xs = new Float32Array(steps + 1);
        const ys = new Float32Array(steps + 1);
        for (let k = 0; k <= steps; k++) {
          // Height follows the fall: rows bunch near the lip (slow water) and open out below (fast water).
          const u = k / steps;
          ys[k] = 2 + fallH * (0.22 * u + 0.78 * u * u);
        }
        for (let k = 0; k < steps; k++) {
          const u = k / steps;
          raw[k] = moves[Math.floor(rand() * moves.length)] * SLOPE * (ys[k + 1] - ys[k]) * (0.25 + 0.75 * u);
        }
        // 3-step moving average of the sideways steps, then integrate.
        let x = x0;
        xs[0] = x;
        for (let k = 0; k < steps; k++) {
          const a = raw[Math.max(0, k - 1)];
          const c = raw[Math.min(steps - 1, k + 1)];
          x += (a + raw[k] + c) / 3;
          xs[k + 1] = x;
        }
        const b = Math.min(1, Math.max(0, band(x0)));
        paths.push({
          xs,
          ys,
          t0: rand() * STAGGER_S,
          drawn: 0,
          alpha: (0.25 + 0.75 * b) * (0.7 + rand() * 0.3),
          arrived: false,
        });
      }
    }

    /** Draw segments [from, to) of a path, batching runs of equal (quantised) alpha into one stroke. */
    function strokeRange(p: Path, from: number, to: number) {
      if (to <= from) return;
      ctx!.strokeStyle = color;
      ctx!.lineWidth = 1;
      let runAlpha = -1;
      ctx!.beginPath();
      for (let k = from; k < to; k++) {
        const mx = (p.xs[k] + p.xs[k + 1]) / 2;
        const my = (p.ys[k] + p.ys[k + 1]) / 2;
        // Fade in over the first 60px (the lip) and out over the last 40px (spray above the pool).
        const lip = smooth(0, 60, my) * (1 - 0.85 * smooth(poolTop - 60, poolTop - 8, my));
        const a = Math.round(baseAlpha * p.alpha * lip * mask(mx, my) * 200) / 200;
        if (a !== runAlpha) {
          if (runAlpha > 0) ctx!.stroke();
          ctx!.beginPath();
          ctx!.globalAlpha = a;
          ctx!.moveTo(p.xs[k], p.ys[k]);
          runAlpha = a;
        }
        ctx!.lineTo(p.xs[k + 1], p.ys[k + 1]);
      }
      if (runAlpha > 0) ctx!.stroke();
      ctx!.globalAlpha = 1;
    }

    /** Index of the last vertex a path's head has reached at time t (gravity: distance grows with t squared). */
    function headIndex(p: Path, t: number) {
      const steps = p.xs.length - 1;
      if (t <= p.t0) return 0;
      const u = Math.min(1, ((t - p.t0) / FALL_S) ** 2);
      const target = p.ys[0] + u * (p.ys[steps] - p.ys[0]);
      let lo = 0;
      let hi = steps;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (p.ys[mid] <= target) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    }

    function drawPool(t: number) {
      ctx!.clearRect(0, poolTop - 4, W, H - poolTop + 4);
      const live = ripples.filter((r) => t - r.t < RIPPLE_S);
      ripples = live;
      const step = 6;
      // The rules fade out at both open ends instead of stopping hard.
      const g = ctx!.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, clear);
      g.addColorStop(0.14, color);
      g.addColorStop(0.86, color);
      g.addColorStop(1, clear);
      ctx!.strokeStyle = g;
      ctx!.lineWidth = 1;
      // One pass over the ripples per x: sin(a - j*0.6) = sin a cos(j*0.6) - cos a sin(j*0.6), so every rule
      // reuses the same two sums instead of re-evaluating every ripple.
      const cols = Math.ceil(W / step) + 2;
      const S = new Float32Array(cols);
      const C = new Float32Array(cols);
      if (live.length) {
        for (let c = 0; c < cols; c++) {
          const x = c * step;
          let sv = 0;
          let cv = 0;
          for (const r of live) {
            const dist = Math.abs(x - r.x);
            if (dist > 160) continue;
            const age = t - r.t;
            const w = r.a * Math.exp(-age / (RIPPLE_S * 0.35)) * Math.exp(-dist / 60);
            const ph = age * 9 - dist * 0.09;
            sv += w * Math.sin(ph);
            cv += w * Math.cos(ph);
          }
          S[c] = sv;
          C[c] = cv;
        }
      }
      POOL_RULES.forEach((off, j) => {
        const y = poolTop + off + 0.5;
        if (y > H - 2) return;
        // Rules darken slightly with depth, like a surface seen at an angle.
        ctx!.globalAlpha = Math.min(1, baseAlpha * (1.5 + j * 0.25));
        ctx!.beginPath();
        const depth = 1 - j * 0.12;
        const cj = Math.cos(j * 0.6) * depth;
        const sj = Math.sin(j * 0.6) * depth;
        for (let c = 0; c < cols; c++) {
          const dy = S[c] * cj - C[c] * sj;
          if (c === 0) ctx!.moveTo(0, y + dy);
          else ctx!.lineTo(c * step, y + dy);
        }
        ctx!.stroke();
      });
      ctx!.globalAlpha = 1;
    }

    /** Full redraw at time t (resize, theme change, fonts, the settled frame). */
    function redraw(t: number) {
      ctx!.clearRect(0, 0, W, H);
      for (const p of paths) {
        const to = headIndex(p, t);
        strokeRange(p, 0, to);
        p.drawn = to;
        p.arrived = to >= p.xs.length - 1;
      }
      drawPool(t);
    }

    /** Advance the clock by dt seconds and draw what changed. Returns true once everything has settled. */
    function advance(dt: number): boolean {
      clock += dt;
      const t0 = performance.now();

      let allArrived = true;
      let lastArrival = 0;
      for (const p of paths) {
        const to = headIndex(p, clock);
        if (to > p.drawn) {
          strokeRange(p, p.drawn, to);
          p.drawn = to;
        }
        const end = p.xs.length - 1;
        if (!p.arrived && to >= end) {
          p.arrived = true;
          ripples.push({ x: p.xs[end], t: clock, a: 1.2 + p.alpha });
        }
        if (!p.arrived) allArrived = false;
        lastArrival = Math.max(lastArrival, p.t0 + FALL_S);
      }
      drawPool(clock);

      const ms = performance.now() - t0;
      cost.frames++;
      cost.total += ms;
      cost.max = Math.max(cost.max, ms);
      report();

      if (allArrived && clock > lastArrival + RIPPLE_S) {
        ripples = [];
        drawPool(clock);
        return true;
      }
      return false;
    }

    function frame(now: number) {
      raf = 0;
      if (!visible || !inView || done) return;
      // The flag is written on the first frame that draws, not at mount, so a mount that is torn down before it
      // paints (React StrictMode in development) does not use up the session's one run.
      if (cost.frames === 0) markPlayed();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      done = advance(dt);
      if (done) report();
      else raf = requestAnimationFrame(frame);
    }

    function kick() {
      if (!raf && !done && visible && inView) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    }

    function refresh() {
      fitLayer();
      build();
      redraw(clock);
    }

    readColors();
    refresh();
    report();
    if (bench) {
      // Run the whole animation at a simulated 60fps without rAF, to measure the per-frame draw cost in a
      // throttled or background tab; then show the settled frame.
      clock = 0;
      redraw(clock);
      for (let i = 0; i < 1200 && !advance(1 / 60); i++);
      done = true;
      report();
    }
    kick();

    let lastW = layer.offsetWidth;
    let lastH = layer.offsetHeight;
    const ro = new ResizeObserver(() => {
      fitLayer();
      if (layer.offsetWidth === lastW && layer.offsetHeight === lastH && W > 1) return;
      lastW = layer.offsetWidth;
      lastH = layer.offsetHeight;
      build();
      redraw(clock);
    });
    ro.observe(hero);
    ro.observe(layer);
    // The viewport can change width without the hero changing (the layer tracks the viewport, not the hero).
    window.addEventListener("resize", refresh);

    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      kick();
    });
    io.observe(layer);

    const onVis = () => {
      visible = document.visibilityState === "visible";
      kick();
    };
    const onTheme = () => {
      readColors();
      redraw(clock);
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("ak:theme", onTheme);
    // Web fonts move the text, so the quiet zones move too.
    let alive = true;
    document.fonts?.ready.then(() => {
      if (!alive) return;
      measureQuiet();
      redraw(clock);
    });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      raf = 0;
      done = true;
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("resize", refresh);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("ak:theme", onTheme);
    };
  }, []);

  return (
    <div
      ref={layerRef}
      aria-hidden
      data-print="hide"
      className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-full -translate-x-1/2"
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  );
}
