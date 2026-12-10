import { scaleLinear, scaleLog } from "@visx/scale";
import { interpolateLab } from "@visx/vendor/d3-interpolate";
import { line, symbol, symbolCircle } from "@visx/vendor/d3-shape";

import { resolveCssColor } from "@/components/charts/use-chart-colors";
import { FAN_RUNS, RUN_MONTHS, RUN_POINTS, RUN_YEARS } from "@/lib/montecarlo";

import {
  BUCKETS,
  FADE_FLOOR,
  FADE_TO,
  FAN_WIDTH,
  VH,
  YEAR_POINTS,
  Y_DOMAIN,
  bucketOf,
  bucketWeight,
  endingRanks,
} from "./fan-geometry";
import type { FanStore, FanViewLike } from "./fan-store";

/**
 * One canvas view of the shared fan (fan-store.ts): the hero or the explorer.
 *
 * - One visible canvas (device pixel ratio capped at 3) and two offscreen buffers of the same size, front and back.
 *   A buffer holds the stored runs in ink through their yearly points (0.9px, round joins and caps), bucket by
 *   bucket by the rank of their ending at `--fan-alpha` times the bucket's weight, then faded in from $1 with a
 *   destination-in gradient, as fan-geometry.ts sets out.
 * - Per frame (only while the view is on screen): clear; the front buffer (during a cross-fade, front and back mixed
 *   with "lighter", an exact linear blend); the run that just landed, easing out; the run in progress (1.5px in
 *   `--series-3` ochre, the one coloured line, month by month, the head interpolated in log value, a 3px head dot, a
 *   soft 6px glow); the runs ending in the
 *   density bar's band, when one is read; the highlighted run and the reading rule.
 * - A new picture (after a landing or a resize) is built into the back buffer in slices of at most 3ms per frame,
 *   cross-faded in over 600ms and swapped. The old picture stays meanwhile (stretched during a resize); nothing is
 *   ever cleared to blank. A theme change rebuilds at once, in the same task as the attribute flip, so the theme's
 *   view transition captures the new colours.
 * - The top and bottom 28px fade out through a CSS mask on the canvas's wrapper (the still frame sits in the same
 *   wrapper), so the canvas and the still fade identically.
 * - Every line goes through d3-shape's line().context(), the dots through symbol(); scales from @visx/scale.
 */

const SLICE_MS = 3;
const FADE_MS = 600;
/** cubic-bezier(0.22, 1, 0.36, 1) is the quintic ease-out. */
const easeOut = (t: number) => 1 - (1 - t) ** 5;
/** A 3px-radius dot. */
const DOT_AREA = Math.PI * 9;

const YEARS_I = Array.from({ length: YEAR_POINTS }, (_, i) => i);
/** Month indices 0 to 240 and one more slot for the interpolated head. */
const MONTHS_I = Array.from({ length: RUN_POINTS + 1 }, (_, i) => i);
const PAIR = [0, 1];

type Colours = { ink: string; live: string; glow: string; rule: string; alpha: number };

export type FanOverlay = {
  /** The year being read (0 to 20), or null. */
  year: number | null;
  /** The highlighted or followed run's slot, or -1. */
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
  return {
    ink,
    live,
    glow: interpolateLab(live, "transparent")(0.55),
    rule: resolveCssColor(cs.getPropertyValue("--border-strong")) ?? "rgba(25, 30, 40, 0.55)",
    alpha: Number.isFinite(alpha) ? alpha : 0.07,
  };
}

function makeBuffer() {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  return c;
}

export class FanView implements FanViewLike {
  inView = false;
  /** The first picture is complete (the canvas can replace the still). */
  ready = false;
  overlay: FanOverlay = { year: null, slot: -1, dot: false };

  private ctx: CanvasRenderingContext2D;
  private front = makeBuffer();
  private back = makeBuffer();
  private colours: Colours = readColours();

  /** CSS size of the canvas, the plot's width and the device pixel ratio. */
  private w = 0;
  private h = 0;
  private plotW = 0;
  private dpr = 1;
  /** The front buffer holds a picture (drawn stretched until a rebuild lands). */
  private built = false;

  private x = scaleLinear<number>({ domain: [0, RUN_MONTHS], range: [0, 1] });
  private y = scaleLog<number>({ domain: Y_DOMAIN, range: [1, 0] });

  /** The back-buffer build in progress: the next age to draw, or null. */
  private job: { age: number; ctx: CanvasRenderingContext2D; target: HTMLCanvasElement } | null = null;
  private rebuildPending = false;
  private fadeStart: number | null = null;
  /** The run that just landed, drawn over the fan while it eases out. */
  private landing: { start: number | null } | null = null;
  private landingRun = new Float32Array(RUN_POINTS);

  /* Line generators read these fields, set just before each call (no allocation per line or per frame). */
  private slot = 0;
  private unitPx = 0;
  private yearPx = 0;
  private path: Float32Array = this.landingRun;
  private limit = 0;
  private headX = 0;
  private headY = 0;
  private ranks: Float32Array = new Float32Array(FAN_RUNS);
  /** The build's drawing order: slots by bucket, oldest first within a bucket. */
  private order: number[] = [];
  private ruleX = 0;

  constructor(
    private store: FanStore,
    private canvas: HTMLCanvasElement,
    private options: { highlight: HighlightStyle; onReady?: () => void },
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("FanView: no 2D context");
    this.ctx = ctx;
  }

  /* ---------------------------------------------------------------- generators */

  private yearLine(ctx: CanvasRenderingContext2D) {
    return line<number>()
      .x((i) => i * this.yearPx)
      .y((i) => this.store.units[this.slot * YEAR_POINTS + i] * this.unitPx)
      .context(ctx);
  }
  private monthLine(ctx: CanvasRenderingContext2D) {
    return line<number>()
      .defined((i) => i <= this.limit + 1)
      .x((i) => (i === this.limit + 1 ? this.headX : this.x(i)))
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

  /* ---------------------------------------------------------------- size and colour */

  /** The canvas's box changed. Resizes the visible canvas and redraws it in the same task (never blank). */
  resize(width: number, height: number, strip: number) {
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
    if (!this.built) this.startBuild();
    else {
      this.rebuildPending = true;
      this.draw(performance.now());
    }
    this.store.kick();
  }

  recolour() {
    this.colours = readColours();
    if (!this.built || !this.w) return;
    // Rebuild at once: the theme switch's view transition captures the canvas right after this task.
    this.fadeStart = null;
    this.landing = null;
    this.rebuildPending = false;
    this.buildNowInto(this.front);
    this.draw(performance.now());
  }

  /** Build the whole first picture now (returning to Home after the fan moved on, when the still is out of date). */
  buildNow() {
    if (!this.w) return;
    this.buildNowInto(this.front);
    this.built = true;
    this.markReady();
    this.draw(performance.now());
  }

  private markReady() {
    if (this.ready) return;
    this.ready = true;
    this.options.onReady?.();
  }

  /* ---------------------------------------------------------------- buffers */

  private startBuild(target: HTMLCanvasElement = this.built ? this.back : this.front) {
    if (!this.w) return;
    target.width = this.canvas.width;
    target.height = this.canvas.height;
    const ctx = target.getContext("2d");
    if (!ctx) return;
    this.job = { age: 0, ctx, target };
    this.rebuildPending = false;
  }

  private buildNowInto(target: HTMLCanvasElement) {
    this.startBuild(target);
    this.buildSlice(Infinity);
  }

  /** Draw stored runs into the job's buffer until `budget` ms pass; returns true when the picture is complete. */
  private buildSlice(budget: number): boolean {
    const job = this.job;
    if (!job) return true;
    const { ctx } = job;
    const t0 = performance.now();
    const { store, colours } = this;
    if (job.age === 0) {
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
    }
    this.unitPx = this.h / VH;
    this.yearPx = this.plotW / RUN_YEARS;
    const runLine = this.yearLine(ctx);
    if (job.age === 0) {
      this.ranks = endingRanks(store.units, FAN_RUNS, YEAR_POINTS, RUN_YEARS);
      const byBucket: number[][] = Array.from({ length: BUCKETS }, () => []);
      for (let age = 0; age < FAN_RUNS; age++) {
        const slot = (store.head + age) % FAN_RUNS;
        byBucket[bucketOf(this.ranks[slot])].push(slot);
      }
      this.order = byBucket.flat();
      ctx.lineWidth = FAN_WIDTH;
      ctx.strokeStyle = colours.ink;
    }
    let bucket = -1;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.plotW, this.h);
    ctx.clip();
    while (job.age < FAN_RUNS) {
      const slot = this.order[job.age];
      const b = bucketOf(this.ranks[slot]);
      if (b !== bucket) {
        bucket = b;
        ctx.globalAlpha = colours.alpha * bucketWeight(b);
      }
      this.slot = slot;
      ctx.beginPath();
      runLine(YEARS_I);
      ctx.stroke();
      job.age += 1;
      if (job.age % 8 === 0 && performance.now() - t0 > budget) {
        ctx.restore();
        return false;
      }
    }
    ctx.restore();
    // Fade every path in from $1, so the knot where all runs meet stays clean (the still uses the same mask).
    const fade = ctx.createLinearGradient(0, 0, this.plotW * FADE_TO, 0);
    fade.addColorStop(0, `rgba(0, 0, 0, ${FADE_FLOOR})`);
    fade.addColorStop(1, "rgba(0, 0, 0, 1)");
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    this.job = null;
    if (job.target === this.front) this.built = true;
    return true;
  }

  /* ---------------------------------------------------------------- store hooks */

  landed(run: Float32Array) {
    if (!this.built) return; // the first picture, still being built, will include it
    this.landingRun.set(run);
    this.landing = { start: null };
    if (this.fadeStart === null) this.startBuild();
    else this.rebuildPending = true;
  }

  setOverlay(next: FanOverlay) {
    this.overlay = { ...next, band: this.overlay.band };
    this.requestDraw();
  }

  /** The density bar's band being read (its runs are drawn over the fan), or null. */
  setBand(band: { lo: number; hi: number } | null) {
    this.overlay = { ...this.overlay, band };
    this.requestDraw();
  }

  requestDraw() {
    this.store.kick();
  }

  setInView(inView: boolean) {
    this.inView = inView;
    this.store.kick();
  }

  frame(now: number): boolean {
    if (!this.w) return false;
    if (this.job) {
      const first = !this.built;
      if (this.buildSlice(SLICE_MS)) {
        // The first picture equals the still, so the canvas replaces it with no fade. Draw it before showing it, even
        // if the IntersectionObserver has not reported yet, so the swap never shows an empty canvas.
        if (first) {
          this.draw(now);
          this.markReady();
        }
        else {
          this.fadeStart = now;
          if (this.landing) this.landing.start = now;
        }
      }
    }
    if (this.fadeStart !== null && now - this.fadeStart >= FADE_MS) {
      [this.front, this.back] = [this.back, this.front];
      this.fadeStart = null;
      this.landing = null;
    }
    if (!this.job && this.fadeStart === null && this.rebuildPending) this.startBuild();
    if (this.inView) this.draw(now);
    return this.job !== null || this.fadeStart !== null || this.landing !== null;
  }

  /* ---------------------------------------------------------------- the visible frame */

  private draw(now: number) {
    const { ctx, w, h, colours, store } = this;
    if (!w || !this.built) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);

    // The stored runs: the front picture, or front and back mixed during a cross-fade.
    const fade = this.fadeStart === null ? 0 : easeOut(Math.min(1, (now - this.fadeStart) / FADE_MS));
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

    ctx.strokeStyle = colours.live;
    ctx.fillStyle = colours.live;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const months = this.monthLine(ctx);

    // The run that just landed: full ink, 1.5px, until its new picture is ready; then, with the cross-fade, the line
    // thins to 1px and fades into its tier and the dot fades out.
    if (this.landing) {
      const e = this.landing.start === null ? 0 : easeOut(Math.min(1, (now - this.landing.start) / FADE_MS));
      this.path = this.landingRun;
      this.limit = RUN_MONTHS;
      this.headX = this.x(RUN_MONTHS);
      this.headY = this.y(this.path[RUN_MONTHS]);
      ctx.globalAlpha = 1 - e;
      this.clipped(() => {
        ctx.lineWidth = 1.5 - 0.5 * e;
        ctx.beginPath();
        months(MONTHS_I);
        ctx.stroke();
      });
      this.dotAt(ctx, this.headX, this.headY);
      ctx.globalAlpha = 1;
    }

    // The runs ending in the density bar's band, over the fan in ink.
    const band = this.overlay.band;
    ctx.strokeStyle = colours.ink;
    ctx.fillStyle = colours.ink;
    if (band) {
      const runLine = this.yearLine(ctx);
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 1;
      this.clipped(() => {
        for (let s = 0; s < FAN_RUNS; s++) {
          const v = store.endings[s];
          if (v < band.lo || v >= band.hi) continue;
          this.slot = s;
          ctx.beginPath();
          runLine(YEARS_I);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
    }

    // The run in progress, in ochre.
    ctx.strokeStyle = colours.live;
    ctx.fillStyle = colours.live;
    if (!store.reduced) {
      const m = store.month;
      const k = Math.min(RUN_MONTHS - 1, Math.floor(m));
      const f = m - k;
      const cur = store.current;
      this.path = cur;
      this.limit = k;
      this.headX = this.x(m);
      this.headY = this.y(Math.exp(Math.log(cur[k]) * (1 - f) + Math.log(cur[k + 1]) * f));
      this.clipped(() => {
        ctx.lineWidth = 1.5;
        // A soft glow under the live run (shadowBlur is in device pixels).
        ctx.shadowColor = colours.glow;
        ctx.shadowBlur = 6 * this.dpr;
        ctx.beginPath();
        months(MONTHS_I);
        ctx.stroke();
      });
      // The head dot fades in over the first three months, so a new run never pops in at $1 (the landing dot
      // is fading out at the same time).
      ctx.globalAlpha = Math.min(1, m / 3);
      this.dotAt(ctx, this.headX, this.headY);
      ctx.globalAlpha = 1;
    }

    // The highlighted run and the reading rule, in ink.
    ctx.strokeStyle = colours.ink;
    ctx.fillStyle = colours.ink;
    const { year, slot, dot } = this.overlay;
    if (slot >= 0) {
      const { width, alpha } = this.options.highlight;
      this.path = store.runs.subarray(slot * RUN_POINTS, (slot + 1) * RUN_POINTS);
      this.limit = RUN_MONTHS;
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
      if (slot >= 0 && dot) this.dotAt(ctx, this.x(year * 12), this.y(this.path[year * 12]));
    }
  }

  private clipped(fn: () => void) {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.plotW, this.h);
    ctx.clip();
    fn();
    ctx.restore();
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
