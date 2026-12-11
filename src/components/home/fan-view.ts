import { scaleLinear, scaleLog } from "@visx/scale";
import { rgb } from "@visx/vendor/d3-color";
import { interpolateLab } from "@visx/vendor/d3-interpolate";
import { line, symbol, symbolCircle } from "@visx/vendor/d3-shape";

import { resolveCssColor } from "@/components/charts/use-chart-colors";
import { FAN_RUNS, RUNS, RUN_MONTHS, RUN_POINTS, RUN_YEARS } from "@/lib/montecarlo";

import {
  BUCKETS,
  DENSITY_BINS,
  DENSITY_MAX,
  DENSITY_REF,
  FADE_FLOOR,
  FADE_TO,
  FAN_WIDTH,
  FIELD_COLUMNS,
  VH,
  YEAR_POINTS,
  Y_DOMAIN,
  bucketOf,
  bucketWeight,
  endingRanks,
} from "./fan-geometry";
import {
  DRY,
  LEAVE,
  SKIP_FADE_MS,
  MEDIAN_DELAY,
  MEDIAN_DRAW,
  depth,
  easeCubic,
  easeSine,
  landedAt,
  penProgress,
  stepAlpha,
  stepLevel,
} from "./fan-schedule";
import type { FanStore, FanViewLike } from "./fan-store";

/**
 * One canvas view of the shared fan (fan-store.ts): the hero or the explorer. Every mark is a function of the store's
 * schedule clock `t`, so a view drawn at any instant (after a resize, a theme switch, a return to Home) shows exactly
 * what the run shows at that instant.
 *
 * Layers, composited each frame on one visible canvas (device pixel ratio capped at 3):
 * 1. Run again only: the old picture, fading out over 400ms while the new first pen starts.
 * 2. The density field (where every counted run sits every second year): the store's 10 x 48 histograms painted into
 *    a 10 x 48 canvas every 100ms and drawn scaled up with image smoothing (a blur that Safari supports), faded in from
 *    $1, at `depth(landed)`: absent for the first 600, deepening through act 4.
 * 3. The settled lines, from offscreen front and back buffers. While running: ink, 0.9px, through the yearly points,
 *    each stamped onto the front buffer when it has dried, at the checkpoint's step alpha (0.55 down to 0.10, times
 *    0.95 in dark), faded in from $1 by a gradient stroke. At a checkpoint the back buffer is rebuilt at the new
 *    alpha in slices of at most 3ms per frame (lines drying meanwhile are stamped on both) and cross-faded in over
 *    600ms with "lighter" (an exact linear blend). In act 5 the back buffer takes the finished ramp instead (six rank
 *    buckets at `--fan-alpha` times their weight, faded in from $1 by one destination-in pass, exactly as the still).
 * 4. The live layer: drying lines (500ms: the monthly pen line fades out as the yearly settled line fades in, ochre
 *    mixing to ink in Lab) and ink pens, drawn into an offscreen buffer that one destination-in pass fades in from $1,
 *    so the knot stays clean; then the ochre pens directly, month by month, the head interpolated in log value, with
 *    a 3px head dot while ten or fewer pens are in flight. No glow.
 * 5. Act 5 and rest: the median of all 10,000 runs, 1.75px ink, drawn left to right once.
 * 6. The hero only: the rug in the density bar's strip (a 1px tick per drawn run at its ending, ochre for 500ms, then
 *    ink at 0.45, fading out as the bar's gradient fades in).
 * 7. Readings: the runs ending in the density bar's band, the highlighted run and the reading rule.
 *
 * The top and bottom 28px fade out through a CSS mask on the canvas's wrapper. Every line goes through d3-shape's
 * line().context(), the dots through symbol(); scales from @visx/scale.
 */

const SLICE_MS = 3;
const FADE_MS = 600;
const FIELD_MS = 100;
/** A 3px-radius dot. */
const DOT_AREA = Math.PI * 9;
/** Pens beyond this many in flight are drawn through their yearly points plus the head. */
const MONTHLY_LIMIT = 40;
/** Head dots and wide pens while this many or fewer are in flight. */
const LEAD_PENS = 10;
const RUG_ALPHA = 0.45;
/** The density field fades in from $1 over this share of the plot's width (as the still's FanDensity). */
const FIELD_FADE_TO = 0.35;

const YEARS_I = Array.from({ length: YEAR_POINTS + 1 }, (_, i) => i);
/** Month indices 0 to 240 and one more slot for the interpolated head. */
const MONTHS_I = Array.from({ length: RUN_POINTS + 1 }, (_, i) => i);
const PAIR = [0, 1];

type Colours = {
  ink: string;
  live: string;
  rule: string;
  /** Ochre to ink, mixed in Lab (drying). */
  dry: (t: number) => string;
  inkRgb: { r: number; g: number; b: number };
  alpha: number;
  /** Settled alphas read heavier as ivory on navy: 0.95 in dark. */
  stepScale: number;
};

export type FanOverlay = {
  /** The year being read (0 to 20), or null. */
  year: number | null;
  /** The highlighted or followed drawn run, or -1. */
  slot: number;
  /** Draw a dot where the run crosses the read year (following). */
  dot: boolean;
  /** The density bar's band being read: the drawn runs ending in [lo, hi) are drawn over the fan. */
  band?: { lo: number; hi: number } | null;
};

/** How a view draws its highlighted run: the hero 1px at 0.9, the explorer 1.25px at 1. */
export type HighlightStyle = { width: number; alpha: number };

function readColours(): Colours {
  const cs = getComputedStyle(document.documentElement);
  const alpha = parseFloat(cs.getPropertyValue("--fan-alpha"));
  const ink = resolveCssColor(cs.getPropertyValue("--foreground")) ?? "#191e28";
  const live = resolveCssColor(cs.getPropertyValue("--series-3")) ?? ink;
  const c = rgb(ink);
  return {
    ink,
    live,
    rule: resolveCssColor(cs.getPropertyValue("--border-strong")) ?? "rgba(25, 30, 40, 0.55)",
    dry: interpolateLab(live, ink),
    inkRgb: { r: c.r, g: c.g, b: c.b },
    alpha: Number.isFinite(alpha) ? alpha : 0.07,
    stepScale: document.documentElement.dataset.theme === "dark" ? 0.95 : 1,
  };
}

function makeBuffer() {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  return c;
}
const context = (c: HTMLCanvasElement) => c.getContext("2d")!;

type Picture = { mode: "steps"; level: number } | { mode: "ramp" };
type Job = { picture: Picture; i: number; ctx: CanvasRenderingContext2D; ranks: Float32Array | null; order: number[] };

export class FanView implements FanViewLike {
  inView = false;
  armed = false;
  /** The canvas has its first picture (it can replace the still). */
  ready = false;
  overlay: FanOverlay = { year: null, slot: -1, dot: false };

  private ctx: CanvasRenderingContext2D;
  private front = makeBuffer();
  private back = makeBuffer();
  private live = makeBuffer();
  private field = makeBuffer();
  private fieldSmall = makeBuffer();
  private leaving: HTMLCanvasElement | null = null;
  /** Skip: the pens and drying lines as they were, fading out over SKIP_FADE_MS (wall clock). */
  private skipped: { canvas: HTMLCanvasElement; start: number } | null = null;
  private colours: Colours = readColours();

  /** CSS size of the canvas, the plot's width and the device pixel ratio. */
  private w = 0;
  private h = 0;
  private plotW = 0;
  private dpr = 1;

  private x = scaleLinear<number>({ domain: [0, RUN_MONTHS], range: [0, 1] });
  private y = scaleLog<number>({ domain: Y_DOMAIN, range: [1, 0] });

  /** What the front buffer holds, and how many drawn runs are stamped on it (a prefix: runs land in order). */
  private picture: Picture = { mode: "steps", level: 0 };
  private stamped = 0;
  /** The back-buffer build in progress, then its cross-fade (wall-clock start). */
  private job: Job | null = null;
  private fadeStart: number | null = null;
  private fieldAt = -Infinity;
  private fieldLanded = -1;
  private grads = new Map<CanvasRenderingContext2D, CanvasGradient>();

  /* Line generators read these fields, set just before each call (no allocation per line or per frame). */
  private run = 0;
  private unitPx = 0;
  private yearPx = 0;
  private path: ArrayLike<number> = new Float32Array(RUN_POINTS);
  private limit = 0;
  private headX = 0;
  private headY = 0;
  private ruleX = 0;

  constructor(
    private store: FanStore,
    private canvas: HTMLCanvasElement,
    private options: { highlight: HighlightStyle; rug: boolean; onReady?: () => void },
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("FanView: no 2D context");
    this.ctx = ctx;
  }

  /* ---------------------------------------------------------------- generators */

  /** Settled run `run` through its yearly points, up to year `limit` and the head. */
  private yearLine(ctx: CanvasRenderingContext2D, head = false) {
    return line<number>()
      .defined((i) => (head ? i <= this.limit + 1 : i < YEAR_POINTS))
      .x((i) => (head && i === this.limit + 1 ? this.headX : i * this.yearPx))
      .y((i) => (head && i === this.limit + 1 ? this.headY : this.store.units[this.run * YEAR_POINTS + i] * this.unitPx))
      .context(ctx);
  }
  /** `path` month by month up to month `limit`, then the head. */
  private monthLine(ctx: CanvasRenderingContext2D) {
    return line<number>()
      .defined((i) => i <= this.limit + 1)
      .x((i) => (i === this.limit + 1 ? this.headX : this.x(i)))
      .y((i) => (i === this.limit + 1 ? this.headY : this.y(this.path[i])))
      .context(ctx);
  }
  /** `path` (21 yearly values) up to year `limit`, then the head (the median stroke). */
  private yearValues(ctx: CanvasRenderingContext2D) {
    return line<number>()
      .defined((i) => i <= this.limit + 1)
      .x((i) => (i === this.limit + 1 ? this.headX : i * this.yearPx))
      .y((i) => (i === this.limit + 1 ? this.headY : this.y(this.path[i])))
      .context(ctx);
  }
  private ruleLine(ctx: CanvasRenderingContext2D) {
    return line<number>()
      .x(() => this.ruleX)
      .y((i) => i * this.h)
      .context(ctx);
  }
  private dotAt(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    symbol(symbolCircle, DOT_AREA).context(ctx)();
    ctx.fill();
    ctx.restore();
  }
  /** Sets the head at fractional `step` along `values` (stride `per` steps per index), interpolated in log value. */
  private setHead(values: ArrayLike<number>, at: number, per: number, px: number) {
    const last = values.length - 1;
    const k = Math.min(last - 1, Math.floor(at));
    const f = at - k;
    this.limit = k;
    this.headX = at * per * px;
    this.headY = this.y(Math.exp(Math.log(values[k]) * (1 - f) + Math.log(values[k + 1]) * f));
  }

  /* ---------------------------------------------------------------- size and colour */

  /** The canvas's box changed. Resizes and rebuilds in the same task (never blank). */
  resize(width: number, height: number, strip: number) {
    // A box with no area (hidden, not laid out) keeps the last picture: zero-sized canvases cannot be drawn from.
    if (width < 1 || height < 1) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (width === this.w && height === this.h && dpr === this.dpr && width - strip === this.plotW) return;
    this.w = width;
    this.h = height;
    this.plotW = Math.max(0, width - strip);
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.x.range([0, this.plotW]);
    this.y.range([height, 0]);
    this.unitPx = height / VH;
    this.yearPx = this.plotW / RUN_YEARS;
    this.leaving = null;
    this.rebuildNow();
  }

  recolour() {
    this.colours = readColours();
    // Rebuild at once: the theme switch's view transition captures the canvas right after this task.
    if (this.w) this.rebuildNow();
  }

  reset(fade: boolean) {
    if (!this.w) return;
    if (fade && this.ready) {
      // Keep the old picture (without readings) to fade out while the new run starts.
      this.overlay = { year: null, slot: -1, dot: false, band: this.overlay.band };
      const old = this.leaving ?? makeBuffer();
      old.width = this.canvas.width;
      old.height = this.canvas.height;
      const c = context(old);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, old.width, old.height);
      c.drawImage(this.canvas, 0, 0);
      this.leaving = old;
    } else this.leaving = null;
    this.rebuildNow();
  }

  beforeSkip() {
    const s = this.store;
    if (!this.w || !this.ready || s.launched === 0) return;
    const snap = this.skipped?.canvas ?? makeBuffer();
    snap.width = this.canvas.width;
    snap.height = this.canvas.height;
    const c = context(snap);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    // Draw the live layer onto the snapshot instead of the visible canvas.
    const visible = this.ctx;
    this.ctx = c;
    try {
      this.drawLive(s.t);
    } finally {
      this.ctx = visible;
    }
    this.skipped = { canvas: snap, start: performance.now() };
  }

  /** Build the whole picture for the store's present state now, and draw it. */
  rebuildNow() {
    if (!this.w) return;
    const s = this.store;
    this.job = null;
    this.fadeStart = null;
    this.skipped = null;
    this.grads.clear();
    for (const b of [this.front, this.back, this.live, this.field]) {
      b.width = this.canvas.width;
      b.height = this.canvas.height;
    }
    const finished = s.phase === "finishing" || s.phase === "rest";
    this.picture = finished ? { mode: "ramp" } : { mode: "steps", level: stepLevel(s.landed) };
    this.stamped = finished ? FAN_RUNS : this.dryCount();
    this.startJob(this.picture, this.front);
    this.slice(Infinity);
    this.job = null;
    this.paintField(performance.now(), true);
    this.draw(performance.now());
    if (!this.ready) {
      this.ready = true;
      this.options.onReady?.();
    }
  }

  /** Drawn runs that have landed and dried by now. */
  private dryCount() {
    const s = this.store;
    return Math.min(s.landedDrawn, landedAt(s.profile, s.t - DRY));
  }

  /* ---------------------------------------------------------------- buffers */

  /** The $1 fade as a stroke: ink at FADE_FLOOR at the start, full at FADE_TO of the plot (one per buffer). */
  private fadeStroke(ctx: CanvasRenderingContext2D) {
    let g = this.grads.get(ctx);
    if (!g) {
      const { r, g: gg, b } = this.colours.inkRgb;
      g = ctx.createLinearGradient(0, 0, this.plotW * FADE_TO, 0);
      g.addColorStop(0, `rgba(${r}, ${gg}, ${b}, ${FADE_FLOOR})`);
      g.addColorStop(1, `rgba(${r}, ${gg}, ${b}, 1)`);
      this.grads.set(ctx, g);
    }
    return g;
  }

  /** Fade everything in `ctx` in from $1 (alpha FADE_FLOOR at x = 0 to 1 at `to` of the plot; `floor` at the start). */
  private fadeIn(ctx: CanvasRenderingContext2D, to = FADE_TO, floor = FADE_FLOOR) {
    const fade = ctx.createLinearGradient(0, 0, this.plotW * to, 0);
    fade.addColorStop(0, `rgba(0, 0, 0, ${floor})`);
    fade.addColorStop(1, "rgba(0, 0, 0, 1)");
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = "source-over";
  }

  private settledAlpha(level: number) {
    return stepAlpha(level) * this.colours.stepScale;
  }

  /** Stamp drawn run i onto a steps buffer. */
  private stamp(ctx: CanvasRenderingContext2D, i: number, level: number) {
    ctx.globalAlpha = this.settledAlpha(level);
    ctx.strokeStyle = this.fadeStroke(ctx);
    ctx.lineWidth = FAN_WIDTH;
    this.run = i;
    ctx.beginPath();
    this.yearLine(ctx)(YEARS_I);
    ctx.stroke();
  }

  private startJob(picture: Picture, target: HTMLCanvasElement) {
    const ctx = context(target);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    let ranks: Float32Array | null = null;
    let order: number[] = [];
    if (picture.mode === "ramp") {
      ranks = endingRanks(this.store.units, FAN_RUNS, YEAR_POINTS, RUN_YEARS);
      const byBucket: number[][] = Array.from({ length: BUCKETS }, () => []);
      for (let i = 0; i < FAN_RUNS; i++) byBucket[bucketOf(ranks[i])].push(i);
      order = byBucket.flat();
    }
    this.job = { picture, i: 0, ctx, ranks, order };
  }

  /** Draw into the job's buffer until `budget` ms pass; returns true when the picture is complete. */
  private slice(budget: number): boolean {
    const job = this.job;
    if (!job) return true;
    const { ctx, picture } = job;
    const t0 = performance.now();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.plotW, this.h);
    ctx.clip();
    if (picture.mode === "steps") {
      // Up to the lines stamped so far; lines that dry while the job runs are included as it goes.
      while (job.i < this.stamped) {
        this.stamp(ctx, job.i++, picture.level);
        if (job.i % 8 === 0 && performance.now() - t0 > budget) {
          ctx.restore();
          return false;
        }
      }
      ctx.restore();
      return true;
    }
    const runLine = this.yearLine(ctx);
    ctx.lineWidth = FAN_WIDTH;
    ctx.strokeStyle = this.colours.ink;
    let bucket = -1;
    while (job.i < FAN_RUNS) {
      const r = job.order[job.i];
      const b = bucketOf(job.ranks![r]);
      if (b !== bucket) {
        bucket = b;
        ctx.globalAlpha = this.colours.alpha * bucketWeight(b);
      }
      this.run = r;
      ctx.beginPath();
      runLine(YEARS_I);
      ctx.stroke();
      job.i += 1;
      if (job.i % 8 === 0 && performance.now() - t0 > budget) {
        ctx.restore();
        return false;
      }
    }
    ctx.restore();
    // Fade every path in from $1 at once, exactly as the still's mask.
    this.fadeIn(ctx);
    return true;
  }

  /** Paint the density field (every 100ms while runs are being counted, at once for the last count, and on a
   *  rebuild). Returns true if it painted. */
  private paintField(now: number, force = false): boolean {
    const s = this.store;
    if (depth(s.landed) <= 0) return false;
    if (!force && (s.landed === this.fieldLanded || (now - this.fieldAt < FIELD_MS && s.landed < RUNS))) return false;
    this.fieldAt = now;
    this.fieldLanded = s.landed;
    const small = this.fieldSmall;
    small.width = FIELD_COLUMNS;
    small.height = DENSITY_BINS;
    const sc = context(small);
    const img = sc.createImageData(FIELD_COLUMNS, DENSITY_BINS);
    const { r, g, b } = this.colours.inkRgb;
    for (let c = 0; c < FIELD_COLUMNS; c++)
      for (let bin = 0; bin < DENSITY_BINS; bin++) {
        const share = s.hist[c * DENSITY_BINS + bin] / s.landed;
        const o = ((DENSITY_BINS - 1 - bin) * FIELD_COLUMNS + c) * 4;
        img.data[o] = r;
        img.data[o + 1] = g;
        img.data[o + 2] = b;
        img.data[o + 3] = Math.round(Math.min(1, share / DENSITY_REF) * DENSITY_MAX * 255);
      }
    sc.putImageData(img, 0, 0);
    const ctx = context(this.field);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.plotW, this.h);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // Column c is centred on year 2c + 2 and two years wide, as the still's rects.
    ctx.drawImage(small, 0, 0, FIELD_COLUMNS, DENSITY_BINS, this.yearPx, 0, this.yearPx * 2 * FIELD_COLUMNS, this.h);
    ctx.restore();
    this.fadeIn(ctx, FIELD_FADE_TO, 0);
    return true;
  }

  /* ---------------------------------------------------------------- readings */

  setOverlay(next: FanOverlay) {
    this.overlay = { ...next, band: this.overlay.band };
    this.requestDraw();
  }

  /** The density bar's band being read (its runs are drawn over the fan), or null. */
  setBand(band: { lo: number; hi: number } | null) {
    this.overlay = { ...this.overlay, band };
    this.requestDraw();
  }

  private drawPending = false;
  requestDraw() {
    this.drawPending = true;
    this.store.kick();
  }

  setInView(inView: boolean) {
    this.inView = inView;
    // Coming back into view: draw once even at rest (the run may have moved on while this view was away).
    if (inView) this.drawPending = true;
    this.store.kick();
  }
  setArmed(armed: boolean) {
    this.armed = armed;
    this.store.kick();
  }

  /* ---------------------------------------------------------------- the frame */

  frame(now: number): boolean {
    if (!this.w) return false;
    const s = this.store;
    const finished = s.phase === "finishing" || s.phase === "rest";
    const job = this.job;
    const building = job !== null || this.fadeStart !== null;

    if (finished) {
      // Act 5: the finished ramp replaces whatever the buffer holds (a step rebuild or cross-fade in progress is
      // dropped). Once the ramp is built (job done, cross-fading in) it is not started again.
      const rampComing = job?.picture.mode === "ramp" || (this.fadeStart !== null && this.backPicture?.mode === "ramp");
      if (this.picture.mode !== "ramp" && !rampComing) {
        this.fadeStart = null;
        this.startJob({ mode: "ramp" }, this.back);
      }
    } else if (this.picture.mode === "steps") {
      // Stamp the lines that dried since the last frame onto the front buffer (and the back, once it is built).
      const dry = this.dryCount();
      const fctx = context(this.front);
      const bctx = this.fadeStart !== null && job === null ? context(this.back) : null;
      const backLevel = this.backPicture?.mode === "steps" ? this.backPicture.level : 0;
      if (this.stamped < dry) {
        this.clippedOn(fctx, () => {
          for (let i = this.stamped; i < dry; i++) this.stamp(fctx, i, this.picture.mode === "steps" ? this.picture.level : 0);
        });
        if (bctx) this.clippedOn(bctx, () => {
          for (let i = this.stamped; i < dry; i++) this.stamp(bctx, i, backLevel);
        });
        this.stamped = dry;
      }
      // A checkpoint lowered the step alpha: rebuild the back buffer at the new level, then cross-fade.
      const level = stepLevel(s.landed);
      if (!building && level !== this.picture.level) this.startJob({ mode: "steps", level }, this.back);
    }

    if (this.job && this.slice(SLICE_MS)) {
      this.backPicture = this.job.picture;
      this.job = null;
      this.fadeStart = now;
    }
    if (this.fadeStart !== null && now - this.fadeStart >= FADE_MS) {
      [this.front, this.back] = [this.back, this.front];
      this.picture = this.backPicture!;
      this.backPicture = null;
      this.fadeStart = null;
      // The swap itself must reach the screen (at rest nothing else would draw it).
      this.drawPending = true;
    }
    if (this.paintField(now)) this.drawPending = true;
    // Draw whenever the clock moved since the last frame drawn (so the frame where the run reaches its end, the
    // finished frame, is always drawn), and while anything fades.
    const moved = s.t !== this.drawnT || s.sim !== this.drawnSim;
    if (this.skipped && now - this.skipped.start >= SKIP_FADE_MS) {
      this.skipped = null;
      this.drawPending = true;
    }
    if (this.inView && (moved || this.leavingAlpha() > 0 || this.drawPending || this.job || this.fadeStart !== null || this.skipped)) this.draw(now);
    this.drawPending = false;
    return this.job !== null || this.fadeStart !== null || this.skipped !== null;
  }

  private backPicture: Picture | null = null;

  private leavingAlpha() {
    if (!this.leaving) return 0;
    const a = 1 - this.store.t / LEAVE;
    if (a <= 0 && this.store.started) this.leaving = null;
    return Math.max(0, a);
  }

  private clippedOn(ctx: CanvasRenderingContext2D, fn: () => void) {
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.rect(0, 0, this.plotW, this.h);
    ctx.clip();
    fn();
    ctx.restore();
  }
  private clipped(fn: () => void) {
    this.clippedOn(this.ctx, fn);
  }

  /* ---------------------------------------------------------------- the visible frame */

  private drawnT = -1;
  private drawnSim = -1;

  /**
   * The one drawing path for every state, the finished frame included: Skip, the natural end, reduced motion and a
   * rebuild after a theme switch or resize all come here with the same store state and the same buffers (the ramp
   * built by `slice`), so they land on the identical final frame: the density field at full depth, the 600 drawn
   * runs in the finished ink ramp, the median, no rug.
   */
  private draw(now: number) {
    const { ctx, w, h, colours, store: s } = this;
    if (!w) return;
    this.drawnT = s.t;
    this.drawnSim = s.sim;
    const t = s.t;
    const p = s.profile;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);

    // 1. The previous run, fading out (Run again).
    const leaving = this.leavingAlpha();
    if (leaving > 0 && this.leaving) {
      ctx.globalAlpha = leaving;
      ctx.drawImage(this.leaving, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // 2. The density field.
    const g = depth(s.landed);
    if (g > 0) {
      ctx.globalAlpha = g;
      ctx.drawImage(this.field, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // 3. The settled lines: the front picture, or front and back mixed during a cross-fade.
    const fade = this.fadeStart === null ? 0 : Math.min(1, (now - this.fadeStart) / FADE_MS);
    if (fade > 0) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 1 - fade;
      ctx.drawImage(this.front, 0, 0, w, h);
      ctx.globalAlpha = fade;
      ctx.drawImage(this.back, 0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(this.front, 0, 0, w, h);
    }

    // 4. Drying lines and pens (only while the run draws); after Skip, the ones in flight fade out.
    if (s.phase === "running" && s.launched > 0) this.drawLive(t);
    else if (this.skipped) {
      ctx.globalAlpha = Math.max(0, 1 - (now - this.skipped.start) / SKIP_FADE_MS);
      ctx.drawImage(this.skipped.canvas, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // 5. The median, drawn once in act 5, then still.
    if (s.medians && t >= p.finishStart + MEDIAN_DELAY) {
      const f = easeSine((t - p.finishStart - MEDIAN_DELAY) / MEDIAN_DRAW);
      this.path = s.medians;
      this.setHead(s.medians, f * RUN_YEARS, 1, this.yearPx);
      ctx.strokeStyle = colours.ink;
      ctx.globalAlpha = 1;
      this.clipped(() => {
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        this.yearValues(ctx)(YEARS_I);
        ctx.stroke();
      });
    }

    // 6. The rug in the density bar's strip.
    if (this.options.rug) this.drawRug(t, g);

    // 7. Readings.
    this.drawReadings();
  }

  private drawLive(t: number) {
    const { ctx, colours, store: s } = this;
    const p = s.profile;
    const from = this.stamped;
    const landed = s.landedDrawn;
    const launched = s.launchedDrawn;
    const k = launched - landed;
    const penAlpha = Math.min(1, Math.max(0.3, 1.6 / Math.sqrt(Math.max(1, k))));
    const phone = this.plotW < 200;
    const inkWidth = k <= LEAD_PENS ? 1.5 : phone ? 1 : 1.1;
    const level = this.picture.mode === "steps" ? this.picture.level : 0;
    const settled = this.settledAlpha(level);
    const detailed = k + (landed - from) <= MONTHLY_LIMIT;
    const months = this.monthLine(ctx);

    // Faded layer: drying lines' settled halves, ink pens and the ink drying lines.
    const lc = context(this.live);
    let faded = false;
    this.clippedOn(lc, () => {
      lc.globalCompositeOperation = "source-over";
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.clearRect(0, 0, this.live.width, this.live.height);
      lc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      lc.strokeStyle = colours.ink;
      const runYear = this.yearLine(lc);
      const runMonths = this.monthLine(lc);
      const runHead = this.yearLine(lc, true);
      for (let i = from; i < landed; i++) {
        const e = easeCubic((t - p.land[i]) / DRY);
        this.run = i;
        lc.lineWidth = FAN_WIDTH;
        lc.globalAlpha = settled * e;
        lc.beginPath();
        runYear(YEARS_I);
        lc.stroke();
        if (!p.ochre[i] && e < 1) {
          lc.globalAlpha = penAlpha * (1 - e);
          lc.lineWidth = inkWidth;
          lc.beginPath();
          if (detailed) {
            this.path = s.runs.subarray(i * RUN_POINTS, (i + 1) * RUN_POINTS);
            this.limit = RUN_MONTHS - 1;
            this.headX = this.x(RUN_MONTHS);
            this.headY = this.y(this.path[RUN_MONTHS]);
            runMonths(MONTHS_I);
          } else runYear(YEARS_I);
          lc.stroke();
        }
        faded = true;
      }
      lc.globalAlpha = penAlpha;
      lc.lineWidth = inkWidth;
      for (let i = landed; i < launched; i++) {
        if (p.ochre[i]) continue;
        const pr = penProgress(p, i, t);
        if (pr <= 0) continue;
        const path = s.runs.subarray(i * RUN_POINTS, (i + 1) * RUN_POINTS);
        this.run = i;
        lc.beginPath();
        if (detailed) {
          this.path = path;
          this.setHead(path, pr * RUN_MONTHS, 1, this.plotW / RUN_MONTHS);
          runMonths(MONTHS_I);
        } else {
          this.setYearHead(path, pr);
          runHead(YEARS_I);
        }
        lc.stroke();
        faded = true;
      }
    });
    if (faded) {
      lc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.fadeIn(lc);
      ctx.drawImage(this.live, 0, 0, this.w, this.h);
    }

    // Direct: the ochre lines drying into ink, then the ochre pens and their heads.
    this.clipped(() => {
      for (let i = from; i < landed; i++) {
        if (!p.ochre[i]) continue;
        const e = easeCubic((t - p.land[i]) / DRY);
        if (e >= 1) continue;
        this.path = s.runs.subarray(i * RUN_POINTS, (i + 1) * RUN_POINTS);
        this.limit = RUN_MONTHS - 1;
        this.headX = this.x(RUN_MONTHS);
        this.headY = this.y(this.path[RUN_MONTHS]);
        ctx.strokeStyle = colours.dry(e);
        ctx.globalAlpha = 1 - e;
        ctx.lineWidth = 1.5 - (1.5 - FAN_WIDTH) * e;
        ctx.beginPath();
        months(MONTHS_I);
        ctx.stroke();
      }
      ctx.strokeStyle = colours.live;
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.5;
      for (let i = landed; i < launched; i++) {
        if (!p.ochre[i]) continue;
        const pr = penProgress(p, i, t);
        if (pr <= 0) continue;
        this.path = s.runs.subarray(i * RUN_POINTS, (i + 1) * RUN_POINTS);
        this.setHead(this.path, pr * RUN_MONTHS, 1, this.plotW / RUN_MONTHS);
        ctx.beginPath();
        months(MONTHS_I);
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
    // Head dots while ten or fewer pens are in flight, in each pen's own colour.
    if (k <= LEAD_PENS) {
      for (let i = landed; i < launched; i++) {
        const pr = penProgress(p, i, t);
        if (pr <= 0) continue;
        const path = s.runs.subarray(i * RUN_POINTS, (i + 1) * RUN_POINTS);
        this.setHead(path, pr * RUN_MONTHS, 1, this.plotW / RUN_MONTHS);
        ctx.fillStyle = p.ochre[i] ? colours.live : colours.ink;
        ctx.globalAlpha = p.ochre[i] ? 1 : penAlpha;
        this.dotAt(ctx, this.headX, this.headY);
      }
      ctx.globalAlpha = 1;
    }
  }

  /** The head of a pen drawn through yearly points: the year limit and the interpolated head, in px. */
  private setYearHead(path: Float32Array, progress: number) {
    const m = progress * RUN_MONTHS;
    const k = Math.min(RUN_MONTHS - 1, Math.floor(m));
    const f = m - k;
    this.limit = Math.floor(m / 12);
    this.headX = this.x(m);
    this.headY = this.y(Math.exp(Math.log(path[k]) * (1 - f) + Math.log(path[k + 1]) * f));
  }

  private drawRug(t: number, g: number) {
    const { ctx, colours, store: s } = this;
    const n = s.landedDrawn;
    if (!n) return;
    const p = s.profile;
    const barW = this.w - this.plotW > 18 ? 12 : 8;
    const x0 = this.w - barW;
    const settledA = RUG_ALPHA * (1 - g);
    for (let i = 0; i < n; i++) {
      const age = (t - p.land[i]) / DRY;
      let a = settledA;
      if (age < 1) {
        ctx.fillStyle = colours.dry(easeCubic(age));
        a = 1 - (1 - RUG_ALPHA) * easeCubic(age);
        a *= 1 - g;
      } else ctx.fillStyle = colours.ink;
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      ctx.fillRect(x0, Math.round(this.y(s.ending(i))), barW, 1);
    }
    ctx.globalAlpha = 1;
  }

  private drawReadings() {
    const { ctx, colours, store: s } = this;
    const n = s.landedDrawn;
    const months = this.monthLine(ctx);
    // The runs ending in the density bar's band, over the fan in ink.
    const band = this.overlay.band;
    ctx.strokeStyle = colours.ink;
    ctx.fillStyle = colours.ink;
    if (band) {
      const runLine = this.yearLine(ctx);
      ctx.globalAlpha = 0.2;
      this.clipped(() => {
        ctx.lineWidth = 1;
        for (let i = 0; i < n; i++) {
          const v = s.ending(i);
          if (v < band.lo || v >= band.hi) continue;
          this.run = i;
          ctx.beginPath();
          runLine(YEARS_I);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
    }
    const { year, slot, dot } = this.overlay;
    if (slot >= 0 && slot < n) {
      const { width, alpha } = this.options.highlight;
      this.path = s.runs.subarray(slot * RUN_POINTS, (slot + 1) * RUN_POINTS);
      this.limit = RUN_MONTHS - 1;
      this.headX = this.x(RUN_MONTHS);
      this.headY = this.y(this.path[RUN_MONTHS]);
      ctx.globalAlpha = alpha;
      this.clipped(() => {
        ctx.lineWidth = width;
        ctx.beginPath();
        months(MONTHS_I);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    if (year !== null) {
      this.ruleX = Math.round(this.x(year * 12)) + 0.5;
      ctx.strokeStyle = colours.rule;
      ctx.lineWidth = 1;
      ctx.lineCap = "butt";
      ctx.beginPath();
      this.ruleLine(ctx)(PAIR);
      ctx.stroke();
      ctx.lineCap = "round";
      if (slot >= 0 && slot < n && dot) this.dotAt(ctx, this.x(year * 12), this.y(this.path[year * 12]));
    }
  }

  /** The plot's width in CSS px (the landing strip excluded), for pointer maths. */
  get plotWidth() {
    return this.plotW;
  }
  /** The value at a y position in CSS px. */
  valueAt(py: number) {
    return this.y.invert(py);
  }
}
