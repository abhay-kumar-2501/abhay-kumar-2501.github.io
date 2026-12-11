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
  knotDist,
  knotLineCount,
  knotRandom,
  knotSchedule,
  knotStrings,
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
 * - Main canvas (the box spans the window edge to edge and is masked towards its sides by CSS, and from 1024px
 *   towards its top and bottom too): the bands (10th to 90th at 0.035, 25th to 75th at 0.045, both sides), the
 *   strings and the ink dot at Today. A string is one drawn past joined at Today to one drawn future (`knotStrings`:
 *   the past of rank i to the future of rank n - 1 - i), one stroke from 20 years ago to 20 years out: 0.75px ink
 *   warmed toward the ochre, alpha 0.24 - 0.15 * dist (dist 0 at the median rank, 1 at the extremes); 30 on phones,
 *   44 to 72 with the width (`knotLineCount`). The ends reach the box's sides. Each half is d3 `curveBasis` (a uniform
 *   cubic B-spline that passes through both ends) through a point every 4 years, flattened once per layout, and the
 *   two halves are joined at Today (one spline through both would miss Today), so a string can be drawn part of the way.
 * - Overlay canvas (masked the same way): the highlight, 2px `--series-3` over a 5px `--background` edge
 *   and the ink dot at Today; then the light that travels along it.
 * - Layout: one log scale both sides, fitted so the drawn lines and the highlight fill the box between the room kept
 *   at its top and bottom (`Frame`); Today where the rise and the fall share the height, and, when the intro sits
 *   over the drawing, held 48 to 52 percent down the box from 1024px, and below the reach of any solid zone (the
 *   action row) that crosses the centre axis. Both canvases then have the text's zones taken out on every frame
 *   (rendered once per layout to an offscreen mask and applied with one `destination-out` draw): under the name and
 *   the paragraph, one block, the drawing keeps a sixth of its ink (12px around it, then a 96px soft edge), so lines
 *   may run behind the paragraph without competing with it; the button and the two links are cut out of the strings
 *   fully (each row as one zone, 8px, then a 24px soft edge), so the text keeps its contrast. The highlight is not
 *   cut by them, unless the gold line itself crosses one (then 4px and an 8px edge there).
 * - Data: the 10,000 futures and their bands are made on the first resize (in the mount effect, after hydration), so
 *   the first frame shows at once, and again on "Draw again" (a task later, so the press paints first; presses while
 *   one is pending are ignored), each time from a fresh seed (crypto.getRandomValues), so no two visits draw the same
 *   futures. The drawn lines of both sides and the highlight are picked from the same seed (src/lib/knot.ts:
 *   stratified random picks, so the past side's lines differ too), once per seed and line count; a resize only redoes
 *   scales and curves.
 * - The clock `t` (seconds) runs only while the box is on screen, the tab is visible and motion is allowed (dt capped
 *   at 100ms; the first frame back takes dt = 0). The build starts the first time half the box is on screen. While
 *   nothing moves (between the build and a pass of the light, and during its rests) no frame is requested: a timer
 *   wakes the clock for the next pass, and is cleared whenever the clock stops.
 *   The build (`knotSchedule`): at t = 0 the four bands and the Today dot, already there. Then the strings, each drawn
 *   whole from 20 years ago through Today over 1.0s (smoothstep, fastest at Today), the median first and then
 *   alternating outward, starts spread evenly from 0.5s to 2.9s (ending at 3.9s); then the gold string, drawn the
 *   same way from 4.0s to 5.2s, the end of the build. Phones (below 640px): 0.7s a string from 0.2s to 1.3s (ending
 *   at 2.0s), the gold string 2.1s to 2.9s. From 0.7s after the build a soft light passes along the gold string
 *   (3.5s on a highlight up to 1,500px long, up to 5s on longer ones), rests (4s) and repeats. The
 *   light is drawn source-over (a `lighter` blend washes out to white on the ivory ground): a faint 7px ochre haze
 *   and a 2px core of the ochre token lifted in Lab lightness, so it reads as light on the line in both themes.
 * - Reduced motion: no clock. The finished frame and the static highlight, no light.
 */

/** The light's pass: 3.5s on a highlight up to 1,500px long, longer with the square root of its length beyond that, at most 5s. */
const GLOW_PASS = 3.5;
const GLOW_PASS_MAX = 5;
const GLOW_REST = 4;
/**
 * How the drawing is softened under the text: the intro's text block (`soft`) keeps a sixth of the ink, at full
 * strength this far around it and fading back over a wide edge, so lines may run behind the paragraph but never
 * compete with it; the action row's button and links (`solid`) are cut out fully, with a shorter soft edge.
 */
const SOFT = { strength: 0.84, pad: 12, feather: 96 };
const SOLID = { strength: 1, pad: 8, feather: 24 };
/** The bands under the action row fade out over a wider edge first (the strings' 24px edge alone leaves a visible
 * step in a band's wash). */
const SOLID_BAND = { strength: 1, pad: 8, feather: 96 };
/** A solid zone the highlight itself would cross: only a small cut, so the gold never runs through a control. */
const SOLID_GOLD = { strength: 1, pad: 4, feather: 8 };
type ZoneStyle = typeof SOFT;
/** Today is never softened: the soft block's mask is cleared within `r` of it, fading back over `f`. Only the soft
 * block reaches this close (the action row keeps Today below its reach), and no text sits this near Today. */
const TODAY_CLEAR = { r: 20, f: 44 };
/** How far a zone reaches past its text (its pad and soft edge): Today stays 12px further below any solid zone whose
 * reach crosses the centre axis, so neither the dot nor the lines meeting it are ever cut. */
const reach = (z: Zone) => (z.soft ? SOFT : SOLID).pad + (z.soft ? SOFT : SOLID).feather;
/** Line segments per B-spline piece when flattened. */
const PER = 24;
/** Slices of the light along its length. */
const GLOW_K = 22;

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

type Stroke = { pts: Float32Array; t0: number; a: number; style: string };
type Band = { up: Float32Array; lo: Float32Array; a: number; style: string };
type Colors = { ink: string; wash: string; bg: string; ochre: string; light: string };
/** Stroke and fill styles made once per theme (never parsed per frame). */
type Styles = { dot: string; edge: string; haze: string[]; core: string[] };
type Mask = { c: HTMLCanvasElement; x: number; y: number };
type Picks = { drawnPast: KnotPath[]; drawnFuture: KnotPath[]; hiPast: KnotPath; hiFuture: KnotPath };
/** A rectangle in the box's CSS px. */
export type Rect = { x0: number; y0: number; x1: number; y1: number };
/** A zone the drawing is softened under: `soft` (the text block, a sixth of the ink left) or solid (cut out). */
export type Zone = Rect & { soft?: boolean };
/**
 * Where the drawing may go in the box: `top` and `bottom`, the room kept free at its top and bottom (the bottom
 * labels when they sit inside the box); `clear`, the zones of the text that sits over the drawing (the name and the
 * paragraph as one block, soft; the button and the two links, solid), applied as one soft-edged mask, Today kept
 * below any solid one whose reach crosses the centre axis; `aim`, when set (from 1024px), the band of the box's height, as
 * fractions from its top, that Today is held in when the data's own balance would put it elsewhere.
 */
export type Frame = { top: number; bottom: number; clear: Zone[]; aim?: [number, number] };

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
  private styles = this.makeStyles();

  private w = 0;
  private h = 0;
  private frameBox: Frame = { top: 10, bottom: 10, clear: [] };
  /** The light's pass for this layout's highlight, in seconds. */
  private pass = GLOW_PASS;
  private dpr = 1;
  /** The build's timing for this layout (`knotSchedule`). */
  private sched = knotSchedule(1, false);
  /** The clear zones' soft-edged masks, rendered once per layout, and where they go (device px): `mask` for the
   * strings (every zone), `hmask` for the highlight (the soft block, and a solid zone only where the line crosses it). */
  private mask: Mask | null = null;
  private hmask: Mask | null = null;
  private bmask: Mask | null = null;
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
   * The box's size in CSS px and where the drawing may go in it (`Frame`). The line ends reach the box's sides (the
   * window's edges). Rebuilds the layout and redraws now, at the same `t`, so a resize never shows an empty frame.
   */
  resize(w: number, h: number, frame: Frame) {
    // At most 2x: the stage is the full viewport, and 3x would more than double the pixels for no visible gain.
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const f = this.frameBox;
    const sameClear = JSON.stringify([frame.clear, frame.aim]) === JSON.stringify([f.clear, f.aim]);
    const same = w === this.w && h === this.h && dpr === this.dpr && frame.top === f.top && frame.bottom === f.bottom;
    if (same && sameClear && this.lines.length) return;
    this.frameBox = frame;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    for (const c of [this.main, this.overlay]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    // The futures on the first resize (the mount effect, after hydration), so the first frame is there at once.
    if (!this.future && w && h) {
      window.clearTimeout(this.loading);
      this.loading = 0;
      this.future = futureData(freshSeed());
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
      this.t = this.sched.end;
    }
    this.draw();
    this.kick();
  }

  /** The theme flipped: new colours, redrawn now (before the next paint). */
  recolour() {
    this.colors = readColors();
    this.styles = this.makeStyles();
    for (const l of this.lines) l.style = alpha(this.colors.wash, l.a);
    for (const b of this.bandShapes) b.style = alpha(this.colors.wash, b.a);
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
    const { end, lightAt } = this.sched;
    if (t < end) return 0;
    if (t < lightAt) return lightAt - t;
    const ph = (t - lightAt) % (this.pass + GLOW_REST);
    return ph < this.pass ? 0 : this.pass + GLOW_REST - ph;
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
    // Once the ink strings are drawn only the highlight's canvas changes.
    this.draw(before <= this.sched.inkEnd);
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
    // 30 lines a side on phones, 44 to 72 with the box's width (knotLineCount).
    const n = knotLineCount(w);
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
    // One log scale both sides, fitted so the drawn lines and the highlight fill the room between `top` and `bottom`:
    // Today where the rise above it and the fall below it share the height, held within `aim` when set, and never
    // inside the reach of a solid zone that crosses the centre axis (Today then sits 12px below it, and the drawing shrinks
    // to fit). The ends reach the box's sides.
    const { top, bottom, clear, aim } = this.frameBox;
    let up = 1e-6;
    let down = 1e-6;
    for (const p of [...drawnPast, ...drawnFuture, hi.past, hi.future])
      for (const v of p) {
        up = Math.max(up, v);
        down = Math.max(down, -v);
      }
    const room = Math.max(1, h - top - bottom);
    let today = top + (room * up) / (up + down);
    if (aim) today = Math.min(Math.max(today, h * aim[0]), h * aim[1]);
    // The gap under the action row wins over keeping a fifth of the room below Today; k then shrinks the drawing to
    // fit. Only the solid zones count: the soft block keeps a sixth of the ink, and lines may run behind it.
    const across = clear.filter((z) => !z.soft && z.x0 - reach(z) < cx && z.x1 + reach(z) > cx);
    if (across.length) {
      const below = Math.max(...across.map((z) => z.y1 + reach(z))) + 12;
      today = Math.max(Math.min(today, h - bottom - room * 0.2), below);
    }
    const k = Math.min((today - top) / up, (h - bottom - today) / down);
    const y = scaleLinear<number>({ domain: [0, 1], range: [today, today - k] });
    const xPast = scaleLinear<number>({ domain: [0, KNOT_YEARS], range: [0, cx] });
    const xFuture = scaleLinear<number>({ domain: [0, KNOT_YEARS], range: [cx, w] });
    const curve = (p: KnotPath, side: "past" | "future", step = 4) => {
      const x = side === "past" ? xPast : xFuture;
      const pts: [number, number][] = [];
      for (let i = 0; i <= KNOT_YEARS; i += step) pts.push([x(i), y(p[i])]);
      return flatten(pts);
    };

    // The bands, there from the first frame.
    const { wash } = this.colors;
    this.bandShapes = [];
    for (const [env, side] of [
      [past.bands, "past"],
      [future.bands, "future"],
    ] as const)
      this.bandShapes.push(
        { up: curve(env[3], side), lo: curve(env[0], side), a: 0.035, style: alpha(wash, 0.035) },
        { up: curve(env[2], side), lo: curve(env[1], side), a: 0.045, style: alpha(wash, 0.045) },
      );

    // The strings: past i joined at Today to future n - 1 - i, the median first and the extremes last.
    const sched = knotSchedule(n, w < 640);
    this.sched = sched;
    const join = (p: KnotPath, f: KnotPath, step = 4) => {
      const a = curve(p, "past", step);
      const b = curve(f, "future", step);
      const pts = new Float32Array(a.length + b.length - 2);
      pts.set(a);
      pts.set(b.subarray(2), a.length);
      return pts;
    };
    this.lines = knotStrings(drawnPast, drawnFuture).map(([p, f], i) => {
      const a = 0.24 - 0.15 * knotDist(i, n);
      return { pts: join(p, f), t0: sched.start[i], a, style: alpha(wash, a) };
    });
    this.today = { x: cx, y: y(0) };

    // The highlight: knots every 2 years, the past then the future, joined at Today.
    const hp = join(hi.past, hi.future, 2);
    this.hp = hp;
    const hc = new Float32Array(hp.length / 2);
    for (let i = 1; i < hc.length; i++) hc[i] = hc[i - 1] + Math.hypot(hp[2 * i] - hp[2 * i - 2], hp[2 * i + 1] - hp[2 * i - 1]);
    this.hc = hc;
    this.pass = Math.min(GLOW_PASS_MAX, GLOW_PASS * Math.sqrt(Math.max(1, hc[hc.length - 1] / 1500)));
    const { mask, hmask, bmask } = this.makeMasks();
    this.mask = mask;
    this.hmask = hmask;
    this.bmask = bmask;
  }

  private makeStyles(): Styles {
    const { ink, bg, ochre, light } = this.colors;
    const e = (k: number) => Math.pow(Math.sin((Math.PI * (k + 0.5)) / GLOW_K), 1.5);
    const ks = Array.from({ length: GLOW_K }, (_, k) => e(k));
    return {
      dot: alpha(ink, 0.9),
      edge: alpha(bg, 0.85),
      haze: ks.map((v) => alpha(ochre, 0.1 * v)),
      core: ks.map((v) => alpha(light, 0.55 * v)),
    };
  }

  /**
   * Render the zones once to an offscreen mask (device px, just their bounding box): each grown by its pad at its
   * strength, then a soft edge `feather` wide (a ramp on each side, a radial one at each corner). Painted source-over,
   * overlapping pieces combine to 1 - (1 - a1)(1 - a2), so one `destination-out` draw of the mask leaves exactly what
   * applying each zone in turn would. The strings get every zone; the highlight only the soft block, plus a small cut
   * of a solid zone where the gold line itself passes through it (so the gold is never erased beside Today but never
   * runs over the button or a link either). The soft block is cleared around Today (`TODAY_CLEAR`), so the knot's
   * point and the lines meeting it keep their ink even where Today sits just under the paragraph's box (1024px).
   * The bands are first cut by the action row with a wider edge (`bmask`, `SOLID_BAND`), so their wash fades out
   * instead of stepping at the strings' short edge.
   */
  private makeMasks() {
    const { clear } = this.frameBox;
    const style = (z: Zone) => (z.soft ? SOFT : SOLID);
    const mask = this.renderMask(clear.map((z) => [z, style(z)]));
    const { hp } = this;
    const crosses = (z: Zone) => {
      const p = SOLID_GOLD.pad + 3;
      for (let i = 0; i < hp.length; i += 2)
        if (hp[i] > z.x0 - p && hp[i] < z.x1 + p && hp[i + 1] > z.y0 - p && hp[i + 1] < z.y1 + p) return true;
      return false;
    };
    const gold = clear.flatMap((z): [Zone, ZoneStyle][] => (z.soft ? [[z, SOFT]] : crosses(z) ? [[z, SOLID_GOLD]] : []));
    const bands = clear.flatMap((z): [Zone, ZoneStyle][] => (z.soft ? [] : [[z, SOLID_BAND]]));
    return { mask, hmask: this.renderMask(gold), bmask: this.renderMask(bands) };
  }

  private renderMask(zones: [Zone, ZoneStyle][]): Mask | null {
    if (!zones.length) return null;
    const { dpr } = this;
    const out = ([, st]: [Zone, ZoneStyle]) => st.pad + st.feather;
    const x = Math.max(0, Math.floor(Math.min(...zones.map((e) => e[0].x0 - out(e))) * dpr));
    const y = Math.max(0, Math.floor(Math.min(...zones.map((e) => e[0].y0 - out(e))) * dpr));
    const x1 = Math.min(this.main.width, Math.ceil(Math.max(...zones.map((e) => e[0].x1 + out(e))) * dpr));
    const y1 = Math.min(this.main.height, Math.ceil(Math.max(...zones.map((e) => e[0].y1 + out(e))) * dpr));
    if (x1 <= x || y1 <= y) return null;
    const c = document.createElement("canvas");
    c.width = x1 - x;
    c.height = y1 - y;
    const g = c.getContext("2d");
    if (!g) return null;
    g.setTransform(dpr, 0, 0, dpr, -x, -y);
    for (const [z, st] of zones) if (z.soft) this.paintZone(g, z, st);
    const { r, f } = TODAY_CLEAR;
    const { x: tx, y: ty } = this.today;
    const disc = g.createRadialGradient(tx, ty, r, tx, ty, r + f);
    for (let i = 0; i <= 8; i++) disc.addColorStop(i / 8, `rgba(0,0,0,${((1 + Math.cos((Math.PI * i) / 8)) / 2).toFixed(3)})`);
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = disc;
    g.fillRect(tx - r - f, ty - r - f, 2 * (r + f), 2 * (r + f));
    g.globalCompositeOperation = "source-over";
    for (const [z, st] of zones) if (!z.soft) this.paintZone(g, z, st);
    return { c, x, y };
  }

  private paintZone(g: CanvasRenderingContext2D, z: Zone, st: ZoneStyle) {
    const { strength: a, pad, feather: f } = st;
    const x0 = z.x0 - pad;
    const y0 = z.y0 - pad;
    const x1 = z.x1 + pad;
    const y1 = z.y1 + pad;
    // At full strength at the zone, nothing at the soft edge's far side, eased between (a cosine, so neither end of
    // the edge shows as a line where many strings cross it).
    const k = (v: number) => `rgba(0,0,0,${(v * a).toFixed(3)})`;
    const ramp = (gr: CanvasGradient) => {
      for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, k((1 + Math.cos((Math.PI * i) / 8)) / 2));
      return gr;
    };
    g.fillStyle = k(1);
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = ramp(g.createLinearGradient(x1, 0, x1 + f, 0));
    g.fillRect(x1, y0, f, y1 - y0);
    g.fillStyle = ramp(g.createLinearGradient(x0, 0, x0 - f, 0));
    g.fillRect(x0 - f, y0, f, y1 - y0);
    g.fillStyle = ramp(g.createLinearGradient(0, y1, 0, y1 + f));
    g.fillRect(x0, y1, x1 - x0, f);
    g.fillStyle = ramp(g.createLinearGradient(0, y0, 0, y0 - f));
    g.fillRect(x0, y0 - f, x1 - x0, f);
    for (const [cx, cy] of [
      [x0, y0],
      [x1, y0],
      [x0, y1],
      [x1, y1],
    ]) {
      g.fillStyle = ramp(g.createRadialGradient(cx, cy, 0, cx, cy, f));
      g.fillRect(cx === x0 ? cx - f : cx, cy === y0 ? cy - f : cy, f, f);
    }
  }

  /** Cut the clear zones out of what `g` holds: one draw of a mask. */
  private cutClear(g: CanvasRenderingContext2D, m: Mask | null) {
    if (!m) return;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "destination-out";
    g.drawImage(m.c, m.x, m.y);
    g.restore();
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
    const { g, dpr } = this;
    const t = this.at;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.lineJoin = "round";
    g.lineCap = "round";
    for (const b of this.bandShapes) {
      g.beginPath();
      trace(g, b.up, 1);
      for (let j = b.lo.length / 2 - 1; j >= 0; j--) g.lineTo(b.lo[2 * j], b.lo[2 * j + 1]);
      g.closePath();
      g.fillStyle = b.style;
      g.fill();
    }
    this.cutClear(g, this.bmask);
    g.lineWidth = 0.75;
    const { draw } = this.sched;
    for (const l of this.lines) {
      const u = (t - l.t0) / draw;
      if (u <= 0) continue;
      g.beginPath();
      trace(g, l.pts, ease(u));
      g.strokeStyle = l.style;
      g.stroke();
    }
    this.dot(g, this.today.x, this.today.y, 2.6, this.styles.dot);
    this.cutClear(g, this.mask);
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
    const { hg, dpr, hp } = this;
    hg.setTransform(dpr, 0, 0, dpr, 0, 0);
    hg.clearRect(0, 0, this.w, this.h);
    const t = this.at;
    const { gold0, gold1 } = this.sched;
    const f = this.reduced ? 1 : ease((t - gold0) / (gold1 - gold0));
    if (f <= 0 || hp.length < 4) return;
    this.drawGold(f, t);
    this.cutClear(hg, this.hmask);
  }

  /** The highlight drawn a fraction `f` of its length, and the light at time `t`. */
  private drawGold(f: number, t: number) {
    const { hg, colors, styles, hp, hc } = this;
    hg.lineJoin = "round";
    hg.lineCap = "round";
    hg.beginPath();
    trace(hg, hp, f);
    hg.strokeStyle = styles.edge;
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
    const { lightAt } = this.sched;
    if (this.reduced || t < lightAt) return;
    const ph = (t - lightAt) % (this.pass + GLOW_REST);
    if (ph >= this.pass) return;
    const total = hc[n - 1];
    const len = 0.14 * total;
    const head = ease(ph / this.pass) * (total + len) - len * 0.2;
    const K = GLOW_K;
    hg.save();
    for (let k = 0; k < K; k++) {
      const a = head - len + (len * k) / K;
      const b = head - len + (len * (k + 1)) / K;
      if (b < 0 || a > total) continue;
      this.segment(Math.max(a - 1, 0), Math.min(b + 1, total));
      hg.lineWidth = 7;
      hg.strokeStyle = styles.haze[k];
      hg.stroke();
      this.segment(Math.max(a - 1, 0), Math.min(b + 1, total));
      hg.lineWidth = 2;
      hg.strokeStyle = styles.core[k];
      hg.stroke();
    }
    hg.restore();
  }
}
