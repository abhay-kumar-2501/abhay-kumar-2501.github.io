import { scaleLinear } from "@visx/scale";
import { lab, rgb } from "@visx/vendor/d3-color";
import { interpolateLab } from "@visx/vendor/d3-interpolate";
import { curveBasis, line } from "@visx/vendor/d3-shape";

import { resolveCssColor } from "@/components/charts/use-chart-colors";
import {
  KNOT_YEARS,
  bands,
  futureKey,
  futurePaths,
  highlight,
  knotRandom,
  pastKey,
  pastStretches,
  pickStratified,
  type KnotPath,
} from "@/lib/knot";
import { RUNS, RUN_YEARS, createRunSource } from "@/lib/montecarlo";

import { INDEX } from "./fan-geometry";

/**
 * The knot's drawing (hero-knot.tsx mounts it): two canvases over one box, the whole frame redrawn each tick (no
 * incremental strokes, so no beading where segments meet).
 *
 * - Main canvas (the box, as wide as the page up to 1680px, is masked towards its sides by CSS): the bands (10th to 90th at 0.035, 25th to 75th at 0.045), the lines
 *   (0.75px ink warmed toward the ochre, alpha by rank: 0.26 to 0.10 left, 0.22 to 0.08 right) and the ink dot at Today. Curves are d3
 *   `curveBasis` (a uniform cubic B-spline that passes through both ends) through a point every 4 years, flattened
 *   once per layout so a line can be drawn part of the way.
 * - Overlay canvas (masked the same way): the highlight, 2px `--series-3` over a 5px `--background` edge
 *   and the ink dot at Today; then the light that travels along it.
 * - Data: the 10,000 futures and their bands are made the first time the box is on screen (not during hydration),
 *   and again on "Draw again" (a task later, so the press paints first; presses while one is pending are ignored),
 *   each time from a fresh seed (crypto.getRandomValues), so no two visits draw the same futures. The drawn lines of
 *   both sides and the highlight are picked from the same seed (src/lib/knot.ts: stratified random picks, so the past
 *   side's lines differ too), once per seed and line count; a resize only redoes scales and curves.
 * - The clock `t` (seconds) runs only while the box is on screen, the tab is visible and motion is allowed (dt capped
 *   at 100ms; the first frame back takes dt = 0). The build starts the first time half the box is on screen. While
 *   nothing moves (between the reveal and a pass of the light, and during its rests) no frame is requested: a timer
 *   wakes the clock for the next pass, and is cleared whenever the clock stops.
 *   0.2 to 7.4s the past lines draw inward, outer first; 0.6 to 4.4s the past bands; 5.4s the Today dot; 6.2 to
 *   13.4s the futures draw outward, inner first; 6.6 to 10.4s their bands. Then the highlight reveals along its
 *   length (1.4s), and from 2.2s after the build a soft light passes along it (3.5s), rests (4s) and repeats. The
 *   light is drawn source-over (a `lighter` blend washes out to white on the ivory ground): a faint 7px ochre haze
 *   and a 2px core of the ochre token lifted in Lab lightness, so it reads as light on the line in both themes.
 * - Reduced motion: no clock. The finished frame and the static highlight, no light.
 */

const BUILD = 13.5;
const REVEAL = 1.4;
const GLOW_AT = BUILD + 2.2;
const GLOW_PASS = 3.5;
const GLOW_REST = 4;
/** The room kept above and below. (The ends' inset from the box's sides is the page gutter, given by `resize`.) */
const ROOM = 10;
/** Line segments per B-spline piece when flattened. */
const PER = 24;

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

type Stroke = { pts: Float32Array; t0: number; t1: number; a: number };
type Band = { up: Float32Array; lo: Float32Array; a: number; t0: number; t1: number };
type Colors = { ink: string; wash: string; bg: string; ochre: string; light: string };
type Picks = { drawnPast: KnotPath[]; drawnFuture: KnotPath[]; hiPast: KnotPath; hiFuture: KnotPath };

const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** Flatten a d3 curve into points: a minimal path context that records lines and splits each Bezier into PER steps. */
function flatten(points: [number, number][]): Float32Array {
  const out: number[] = [];
  let x = 0;
  let y = 0;
  const ctx = {
    moveTo(px: number, py: number) {
      out.push(px, py);
      x = px;
      y = py;
    },
    lineTo(px: number, py: number) {
      out.push(px, py);
      x = px;
      y = py;
    },
    bezierCurveTo(x1: number, y1: number, x2: number, y2: number, px: number, py: number) {
      for (let s = 1; s <= PER; s++) {
        const u = s / PER;
        const v = 1 - u;
        out.push(
          v * v * v * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * px,
          v * v * v * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * py,
        );
      }
      x = px;
      y = py;
    },
    closePath() {},
  };
  line<[number, number]>().curve(curveBasis).context(ctx as unknown as CanvasRenderingContext2D)(points);
  return Float32Array.from(out);
}

/** Path a fraction `f` (0 to 1, by point count) of a flattened line. */
function trace(g: CanvasRenderingContext2D, p: Float32Array, f: number) {
  const n = p.length / 2;
  const k = f * (n - 1);
  const i = Math.floor(k);
  const r = k - i;
  g.moveTo(p[0], p[1]);
  for (let j = 1; j <= i; j++) g.lineTo(p[2 * j], p[2 * j + 1]);
  if (r > 0 && i < n - 1) g.lineTo(p[2 * i] + (p[2 * i + 2] - p[2 * i]) * r, p[2 * i + 1] + (p[2 * i + 3] - p[2 * i + 1]) * r);
}

let PAST: { all: KnotPath[]; bands: KnotPath[] } | null = null;
/** The 1,629 stretches and their bands: computed once per page load. */
function pastData() {
  if (!PAST) {
    const all = pastStretches(INDEX);
    PAST = { all, bands: bands(all) };
  }
  return PAST;
}

/** 10,000 runs of `seed` as log paths, and their bands (`seed` kept for the picks). */
function futureData(seed: number) {
  const yearly = new Float32Array(RUNS * RUN_YEARS);
  const source = createRunSource(INDEX, seed);
  for (let r = 0; r < RUNS; r++) source.nextYears(yearly, r * RUN_YEARS);
  const all = futurePaths(yearly, RUNS);
  return { all, bands: bands(all), seed };
}

function readColors(): Colors {
  const cs = getComputedStyle(document.documentElement);
  const ink = resolveCssColor(cs.getPropertyValue("--foreground")) ?? "#191e28";
  const bg = resolveCssColor(cs.getPropertyValue("--background")) ?? "#f7f4ec";
  const ochre = resolveCssColor(cs.getPropertyValue("--series-3")) ?? "#a87a2a";
  // The light: the ochre token lifted in Lab lightness (by 28, at most to 92, so it stays in gamut and warm).
  const light = lab(ochre);
  light.l = Math.min(92, light.l + 28);
  // The lines and bands: ink warmed a fifth of the way to the ochre in Lab, so they sit in the paper, not on it.
  return { ink, wash: rgb(interpolateLab(ink, ochre)(0.2)).formatRgb(), bg, ochre, light: light.formatRgb() };
}
const alpha = (c: string, a: number) => {
  const v = rgb(c);
  v.opacity = Math.max(0, Math.min(1, a));
  return v.formatRgb();
};

export class KnotView {
  /** Build time in seconds. */
  private t = 0;
  private started = false;
  private inView = false;
  private hidden = document.visibilityState === "hidden";
  private reduced: boolean;
  private raf = 0;
  /** Wakes the clock for the next pass of the light while nothing moves. */
  private sleep = 0;
  /** A pending rebuild of the futures (the first, or Draw again). */
  private loading = 0;
  private last: number | null = null;

  private future: ReturnType<typeof futureData> | null = null;
  /** The drawn lines and highlight for this seed, by line count. */
  private picks = new Map<number, Picks>();
  private colors = readColors();

  private w = 0;
  private inset = 0;
  private h = 0;
  private dpr = 1;
  private g: CanvasRenderingContext2D;
  private hg: CanvasRenderingContext2D;
  private lines: Stroke[] = [];
  private bandShapes: Band[] = [];
  private today = { x: 0, y: 0 };
  /** The highlight, flattened, and its cumulative length at each point. */
  private hp = new Float32Array(0);
  private hc = new Float32Array(0);

  constructor(
    private main: HTMLCanvasElement,
    private overlay: HTMLCanvasElement,
    reduced: boolean,
  ) {
    this.g = main.getContext("2d")!;
    this.hg = overlay.getContext("2d")!;
    this.reduced = reduced;
  }

  /* ---------------------------------------------------------------- inputs */

  /**
   * The box's size in CSS px and the inset of the line ends from its sides (the page gutter, so the labels under the
   * box sit at the true 20 years ago and 20 years from now). Rebuilds the layout and redraws now, at the same `t`.
   */
  resize(w: number, h: number, inset: number) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && inset === this.inset && dpr === this.dpr && this.lines.length) return;
    this.inset = inset;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    for (const c of [this.main, this.overlay]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    this.layout();
    this.draw();
  }

  setInView(inView: boolean, half: boolean) {
    this.inView = inView;
    if (!inView) this.stop();
    if (inView && !this.future && !this.loading) this.load(freshSeed());
    if (half && !this.started && !this.reduced) this.started = true;
    this.kick();
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden;
    if (hidden) this.stop();
    else this.kick();
  }

  setReduced(reduced: boolean) {
    this.reduced = reduced;
    if (reduced) this.stop();
    else if (!this.started) {
      // Motion allowed again after a still frame: keep the finished drawing (no build), and the light may run.
      this.started = true;
      this.t = BUILD + REVEAL;
    }
    this.draw();
    this.kick();
  }

  /** The theme flipped: new colours, redrawn now (before the next paint). */
  recolour() {
    this.colors = readColors();
    this.draw();
  }

  /** "Draw again": a new seed for the futures (the highlight re-picked) and the build from the start. */
  again() {
    if (this.loading || !this.future) return;
    this.load(freshSeed(), true);
  }

  destroy() {
    this.stop();
    window.clearTimeout(this.loading);
    this.loading = 0;
  }

  /** Make the futures of `seed` a task from now, then lay out and draw (from the start of the build if `restart`). */
  private load(seed: number, restart = false) {
    this.loading = window.setTimeout(() => {
      this.loading = 0;
      this.future = futureData(seed);
      this.picks.clear();
      if (restart) {
        this.stop();
        this.t = 0;
        this.started = !this.reduced;
      }
      this.layout();
      this.draw();
      this.kick();
    }, 0);
  }

  /* ---------------------------------------------------------------- the clock */

  private get running() {
    return this.started && this.inView && !this.hidden && !this.reduced && this.lines.length > 0;
  }

  private kick() {
    if (this.raf || this.sleep || !this.running) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  private stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    window.clearTimeout(this.sleep);
    this.raf = 0;
    this.sleep = 0;
    this.last = null;
  }

  /** Seconds until something moves again, or 0 if something moves now. */
  private get still() {
    const t = this.t;
    if (t < BUILD + REVEAL) return 0;
    if (t < GLOW_AT) return GLOW_AT - t;
    const ph = (t - GLOW_AT) % (GLOW_PASS + GLOW_REST);
    return ph < GLOW_PASS ? 0 : GLOW_PASS + GLOW_REST - ph;
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.running) {
      this.last = null;
      return;
    }
    const dt = this.last === null ? 0 : Math.min(now - this.last, 100);
    this.last = now;
    const before = this.t;
    this.t += dt / 1000;
    // After the build only the highlight's canvas changes.
    this.draw(before <= BUILD);
    const wait = this.still;
    if (wait > 0) {
      // Nothing moves until the next pass: no frames until then. The timer moves the clock on by the time it waited.
      this.last = null;
      this.sleep = window.setTimeout(() => {
        this.sleep = 0;
        this.t += wait;
        this.kick();
      }, wait * 1000);
      return;
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  /* ---------------------------------------------------------------- layout */

  private layout() {
    const { w, h, future } = this;
    if (!w || !h || !future) return;
    // 44 lines a side in the tall (desktop) box, 30 in the phone's.
    const n = h >= 300 ? 44 : 30;
    const past = pastData();
    let picked = this.picks.get(n);
    if (!picked) {
      const rand = knotRandom(future.seed + n);
      const drawnPast = pickStratified(past.all, pastKey, n, rand);
      const drawnFuture = pickStratified(future.all, futureKey, n, rand);
      const hi = highlight(past.all, drawnFuture, future.all, rand);
      picked = { drawnPast, drawnFuture, hiPast: hi.past, hiFuture: hi.future };
      this.picks.set(n, picked);
    }
    const { drawnPast, drawnFuture } = picked;
    const hi = { past: picked.hiPast, future: picked.hiFuture };

    const cx = w / 2;
    let most = 0;
    for (const p of [...drawnPast, ...drawnFuture, hi.past, hi.future]) for (const v of p) most = Math.max(most, Math.abs(v));
    const y = scaleLinear<number>({ domain: [-most, most], range: [h - ROOM, ROOM] });
    const xPast = scaleLinear<number>({ domain: [0, KNOT_YEARS], range: [this.inset, cx] });
    const xFuture = scaleLinear<number>({ domain: [0, KNOT_YEARS], range: [cx, w - this.inset] });
    const curve = (p: KnotPath, side: "past" | "future", step = 4) => {
      const x = side === "past" ? xPast : xFuture;
      const pts: [number, number][] = [];
      for (let i = 0; i <= KNOT_YEARS; i += step) pts.push([x(i), y(p[i])]);
      return flatten(pts);
    };

    this.bandShapes = [];
    const addBands = (env: KnotPath[], side: "past" | "future", t0: number) => {
      this.bandShapes.push(
        { up: curve(env[3], side), lo: curve(env[0], side), a: 0.035, t0, t1: t0 + 3.2 },
        { up: curve(env[2], side), lo: curve(env[1], side), a: 0.045, t0: t0 + 0.6, t1: t0 + 3.8 },
      );
    };
    addBands(past.bands, "past", 0.6);
    addBands(future.bands, "future", 6.6);

    // Order of drawing: the past from the outside in, the futures from the inside out.
    const dist = (i: number) => Math.abs((2 * i) / (n - 1) - 1);
    const order = (outFirst: boolean) =>
      Array.from({ length: n }, (_, i) => i).sort((a, b) => (dist(b) - dist(a)) * (outFirst ? 1 : -1));
    this.lines = [];
    order(true).forEach((i, k) => {
      const t0 = 0.2 + (k / n) * 4.6;
      this.lines.push({ pts: curve(drawnPast[i], "past"), t0, t1: t0 + 2.6, a: 0.26 - 0.16 * dist(i) });
    });
    order(false).forEach((i, k) => {
      const t0 = 6.2 + (k / n) * 4.6;
      this.lines.push({ pts: curve(drawnFuture[i], "future"), t0, t1: t0 + 2.6, a: 0.22 - 0.14 * dist(i) });
    });
    this.today = { x: cx, y: y(0) };

    // The highlight: knots every 2 years, the past then the future, joined at Today.
    const a = curve(hi.past, "past", 2);
    const b = curve(hi.future, "future", 2);
    const hp = new Float32Array(a.length + b.length - 2);
    hp.set(a);
    hp.set(b.subarray(2), a.length);
    this.hp = hp;
    const hc = new Float32Array(hp.length / 2);
    for (let i = 1; i < hc.length; i++) hc[i] = hc[i - 1] + Math.hypot(hp[2 * i] - hp[2 * i - 2], hp[2 * i + 1] - hp[2 * i - 1]);
    this.hc = hc;
  }

  /* ---------------------------------------------------------------- drawing */

  /** The time to draw: the clock, or the finished state under reduced motion. */
  private get at() {
    return this.reduced ? Infinity : this.t;
  }

  private draw(main = true) {
    if (!this.w || !this.lines.length) return;
    if (main) this.drawMain();
    this.drawHighlight();
  }

  private drawMain() {
    const { g, dpr, colors } = this;
    const t = this.at;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.lineJoin = "round";
    g.lineCap = "round";
    for (const b of this.bandShapes) {
      const u = ease((t - b.t0) / (b.t1 - b.t0));
      if (u <= 0) continue;
      g.beginPath();
      trace(g, b.up, 1);
      for (let j = b.lo.length / 2 - 1; j >= 0; j--) g.lineTo(b.lo[2 * j], b.lo[2 * j + 1]);
      g.closePath();
      g.fillStyle = alpha(colors.wash, b.a * u);
      g.fill();
    }
    g.lineWidth = 0.75;
    for (const l of this.lines) {
      const u = (t - l.t0) / (l.t1 - l.t0);
      if (u <= 0) continue;
      g.beginPath();
      trace(g, l.pts, u >= 1 ? 1 : 1 - Math.pow(1 - u, 2.2));
      g.strokeStyle = alpha(colors.wash, l.a);
      g.stroke();
    }
    const u = ease((t - 5.4) / 0.6);
    if (u > 0) this.dot(g, this.today.x, this.today.y, 2.6, alpha(colors.ink, 0.9 * u));
  }

  private dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fillStyle = fill;
    g.fill();
  }

  /** Points of the highlight whose length along it is within [a, b]. */
  private segment(a: number, b: number) {
    const { hg, hp, hc } = this;
    hg.beginPath();
    let on = false;
    for (let i = 0; i < hc.length; i++) {
      if (hc[i] < a || hc[i] > b) continue;
      if (on) hg.lineTo(hp[2 * i], hp[2 * i + 1]);
      else hg.moveTo(hp[2 * i], hp[2 * i + 1]);
      on = true;
    }
  }

  private drawHighlight() {
    const { hg, dpr, colors, hp, hc } = this;
    hg.setTransform(dpr, 0, 0, dpr, 0, 0);
    hg.clearRect(0, 0, this.w, this.h);
    const t = this.at;
    const f = this.reduced ? 1 : Math.min(1, (t - BUILD) / REVEAL);
    if (f <= 0 || hp.length < 4) return;
    hg.lineJoin = "round";
    hg.lineCap = "round";
    hg.beginPath();
    trace(hg, hp, f);
    hg.strokeStyle = alpha(colors.bg, 0.85);
    hg.lineWidth = 5;
    hg.stroke();
    hg.beginPath();
    trace(hg, hp, f);
    hg.strokeStyle = colors.ochre;
    hg.lineWidth = 2;
    hg.stroke();
    // No dots at the ends: the box runs to the screen's edges, where the mask fades the line into the ground.
    const n = hc.length;
    this.dot(hg, this.today.x, this.today.y, 4.2, colors.bg);
    this.dot(hg, this.today.x, this.today.y, 2.6, colors.ink);
    // The light: a soft band of warm light that passes left to right, then rests.
    if (this.reduced || t < GLOW_AT) return;
    const ph = (t - GLOW_AT) % (GLOW_PASS + GLOW_REST);
    if (ph >= GLOW_PASS) return;
    const total = hc[n - 1];
    const len = 0.14 * total;
    const head = ease(ph / GLOW_PASS) * (total + len) - len * 0.2;
    const K = 22;
    hg.save();
    for (let k = 0; k < K; k++) {
      const a = head - len + (len * k) / K;
      const b = head - len + (len * (k + 1)) / K;
      if (b < 0 || a > total) continue;
      const e = Math.pow(Math.sin((Math.PI * (k + 0.5)) / K), 1.5);
      this.segment(Math.max(a - 1, 0), Math.min(b + 1, total));
      hg.lineWidth = 7;
      hg.strokeStyle = alpha(colors.ochre, 0.1 * e);
      hg.stroke();
      this.segment(Math.max(a - 1, 0), Math.min(b + 1, total));
      hg.lineWidth = 2;
      hg.strokeStyle = alpha(colors.light, 0.55 * e);
      hg.stroke();
    }
    hg.restore();
  }
}
