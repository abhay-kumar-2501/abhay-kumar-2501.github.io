import { prefersReducedMotion, subscribeReducedMotion } from "@/components/charts/motion-gate";
import { DEFAULT_SEED, FAN_RUNS, RUNS, RUN_MONTHS, RUN_POINTS, RUN_YEARS, createRunSource, quantileOfSorted } from "@/lib/montecarlo";

import { BANDS, DENSITY_BINS, FIELD_COLUMNS, INDEX, YEAR_POINTS, bandOf, densityBin, yearlyUnits } from "./fan-geometry";
import {
  FIGURE_CHECKPOINTS,
  SAY_EVERY,
  landedAt,
  launchedAt,
  penProgress,
  profile,
  type Profile,
  type ProfileName,
} from "./fan-schedule";

/**
 * The fan's one simulation and one clock, shared by every view of it on the page (the hero, the explorer).
 *
 * - Clock: `t` in schedule seconds (fan-schedule.ts). Each frame adds min(dt, 100ms) while the clock may run: the
 *   run has started, it is not finished, motion is not reduced, the tab is visible and some view is on screen.
 *   Otherwise no frame callback is pending and the clock stops exactly where it is; the first frame back takes
 *   dt = 0, so it never jumps.
 * - Start: once, when a view has had 120px of its plot on screen for 300ms (the view's `armed`), the tab is visible
 *   and the fonts are ready. Never on a timer.
 * - Each frame: every run whose launch time has passed is taken from the seeded stream, in index order (the first
 *   600 in full, with their 20 blocks, the rest as yearly values only); every run whose landing time has passed is
 *   counted (its ending, the per-year histograms, the reading bands); at a checkpoint the three end figures are the
 *   10th, 50th and 90th percentiles of the endings so far. At the start of act 5 the per-year medians of all 10,000
 *   are computed. Nothing is replayed from a finished result.
 * - React reads a snapshot (useSyncExternalStore), published at most every 100ms and on every change of phase.
 * - Reduced motion: no run. The finished state of the seed is computed at once (on load, when it is switched on
 *   mid-run, and on Run again).
 * - Memory: 600 x 241 Float32 paths, 10,000 x 20 Float32 yearly values, histograms and endings; reused across runs.
 */

export interface FanViewLike {
  /** True while the view is on screen. */
  readonly inView: boolean;
  /** Enough of the view's plot has been on screen for long enough to start the run. */
  readonly armed: boolean;
  /** Advance the view's own work (buffers, cross-fades) and draw. Returns true if it needs another frame. */
  frame(now: number): boolean;
  /** The store jumped (a new simulation, or straight to the finished state): rebuild from it now. `fade` lets the
   *  old picture fade out while the new run starts. */
  reset(fade: boolean): void;
  /** Skip is about to cancel the pens and drying lines: keep them to fade out. */
  beforeSkip(): void;
  /** Colours changed (the theme flipped): rebuild now, before the next paint. */
  recolour(): void;
}

export type Phase = "idle" | "running" | "finishing" | "rest";
export type Figures = { n: number; p10: number; p50: number; p90: number };
/** What the readout sentence says (fan-readout.tsx words it). */
export type Saying =
  | { kind: "ready" }
  | { kind: "drawing"; year: number; replay: number }
  | { kind: "landed"; run: number; years: readonly number[]; ending: number }
  | { kind: "counting" }
  | { kind: "sorting" }
  | { kind: "rest"; median: number };

export type FanSnapshot = {
  phase: Phase;
  landed: number;
  figures: Figures | null;
  saying: Saying;
  reduced: boolean;
  /** Bumped when a new simulation starts (Run again). */
  sim: number;
  /** Set when a run the visitor asked for finishes: the sentence the live region announces. */
  announce: string;
};

/** The first calendar year of the data (block index 0). */
const FIRST_YEAR = 1871;
const EMIT_MS = 100;
const money = (v: number) => `$${v.toFixed(2)}`;

export class FanStore {
  seed = DEFAULT_SEED;
  profile: Profile;
  sim = 0;
  /** Schedule seconds since the start of the run. */
  t = 0;
  started = false;
  reduced = false;

  /** The drawn runs, month by month (run i at i * 241), their yearly SVG units and their 20 blocks (year indices). */
  readonly runs = new Float32Array(FAN_RUNS * RUN_POINTS);
  readonly units = new Float64Array(FAN_RUNS * YEAR_POINTS);
  readonly blocks = new Int32Array(FAN_RUNS * RUN_YEARS);
  /** Every run's value at the end of years 1 to 20 (run i at i * 20), and its ending. */
  readonly yearly = new Float32Array(RUNS * RUN_YEARS);
  readonly endings = new Float64Array(RUNS);
  /** Landed runs per fine bin at years 2, 4, ... 20 (column c at c * 48); the last column is the bar's. */
  readonly hist = new Int32Array(FIELD_COLUMNS * DENSITY_BINS);
  /** Landed runs per reading band of the density bar. */
  readonly bands = new Int32Array(BANDS);
  launched = 0;
  landed = 0;
  figures: Figures | null = null;
  /** The median at each whole year (0 to 20) of all 10,000 runs, from act 5 on. */
  medians: Float64Array | null = null;

  private source = createRunSource(INDEX, DEFAULT_SEED);
  private saying: Saying = { kind: "ready" };
  private saidAt = -Infinity;
  private pendingSay = -1;
  /** This simulation was started or skipped by the visitor (its finish is announced). */
  private asked = false;
  /** This simulation was skipped to the end (its sentence goes straight to the result). */
  private skipped = false;
  private announce = "";
  private snap: FanSnapshot;
  private dirty = false;
  private lastEmit = -Infinity;

  private views = new Set<FanViewLike>();
  private listeners = new Set<() => void>();
  private raf = 0;
  private last: number | null = null;
  private hidden = false;
  private fontsReady = false;
  private column = new Float32Array(RUNS);

  constructor() {
    this.profile = profile(this.phoneProfile() ? "phoneFirst" : "first");
    this.reduced = prefersReducedMotion();
    this.hidden = document.visibilityState === "hidden";
    if (this.reduced) this.complete();
    this.snap = this.makeSnapshot();
    if (document.fonts) document.fonts.ready.then(() => {
      this.fontsReady = true;
      this.kick();
    });
    else this.fontsReady = true;
    // The simulation lives for the page load, so these listeners are never removed.
    document.addEventListener("visibilitychange", () => {
      this.hidden = document.visibilityState === "hidden";
      // Hidden: cancel the loop outright, so the first frame back starts from dt = 0 (the same instant, no jump).
      if (this.hidden) this.stop();
      else this.kick();
    });
    subscribeReducedMotion(() => {
      this.reduced = prefersReducedMotion();
      if (this.reduced && this.phase !== "rest") {
        this.complete();
        this.views.forEach((v) => v.reset(false));
      }
      this.emit(true);
      this.kick();
    });
    // Theme: redraw synchronously when data-theme flips (a microtask after the attribute changes, so inside a
    // view transition's update callback the new snapshot already has the new colours).
    const mo = new MutationObserver(() => this.views.forEach((v) => v.recolour()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  private phoneProfile() {
    return !window.matchMedia("(min-width: 640px)").matches;
  }

  get phase(): Phase {
    if (!this.started) return "idle";
    if (this.t >= this.profile.total) return "rest";
    if (this.t >= this.profile.finishStart) return "finishing";
    return "running";
  }
  /** Drawn runs landed and launched. */
  get landedDrawn() {
    return Math.min(FAN_RUNS, this.landed);
  }
  get launchedDrawn() {
    return Math.min(FAN_RUNS, this.launched);
  }

  /* ---------------------------------------------------------------- views and React */

  attach(view: FanViewLike) {
    this.views.add(view);
    this.kick();
    return () => {
      this.views.delete(view);
      if (this.views.size === 0) this.stop();
    };
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.snap;

  private makeSnapshot(): FanSnapshot {
    return {
      phase: this.phase,
      landed: this.landed,
      figures: this.figures,
      saying: this.saying,
      reduced: this.reduced,
      sim: this.sim,
      announce: this.announce,
    };
  }
  /** Publish the snapshot now (`force`) or at most every 100ms. */
  private emit(force = false) {
    const now = performance.now();
    if (!force && now - this.lastEmit < EMIT_MS) {
      this.dirty = true;
      return;
    }
    this.dirty = false;
    this.lastEmit = now;
    this.snap = this.makeSnapshot();
    this.listeners.forEach((fn) => fn());
  }

  /* ---------------------------------------------------------------- the clock */

  private get anyInView() {
    for (const v of this.views) if (v.inView) return true;
    return false;
  }
  private get anyArmed() {
    for (const v of this.views) if (v.armed) return true;
    return false;
  }
  private get clockRunning() {
    return this.started && this.t < this.profile.total && !this.reduced && !this.hidden && this.anyInView;
  }

  /** Ask for a frame (a view needs a redraw, or the clock may run or start). */
  kick = () => {
    if (this.raf || this.hidden) return;
    this.raf = requestAnimationFrame(this.frame);
  };

  private stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.last = null;
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (!this.started && !this.reduced && !this.hidden && this.fontsReady && this.anyArmed) {
      this.started = true;
      this.emit(true);
    }
    if (this.clockRunning) {
      // Time-based: real elapsed time, capped at 100ms per frame only for long stalls (a 30 or 60fps device runs
      // at the schedule's pace; a stalled or throttled tab slows down instead of jumping).
      const dt = this.last === null ? 0 : Math.min(now - this.last, 100);
      this.last = now;
      const before = this.phase;
      this.t = Math.min(this.profile.total, this.t + dt / 1000);
      this.advance(before);
    } else {
      this.last = null;
    }
    let busy = false;
    for (const v of this.views) if (v.frame(now)) busy = true;
    if (this.dirty) this.emit();
    if (this.clockRunning || busy || this.dirty) this.raf = requestAnimationFrame(this.frame);
    else this.last = null;
  };

  /* ---------------------------------------------------------------- the simulation */

  private newSimulation(seed: number, name: ProfileName) {
    this.seed = seed;
    this.profile = profile(name);
    this.source = createRunSource(INDEX, seed);
    this.sim += 1;
    this.t = 0;
    this.launched = 0;
    this.landed = 0;
    this.hist.fill(0);
    this.bands.fill(0);
    this.figures = null;
    this.medians = null;
    this.saying = { kind: "ready" };
    this.saidAt = -Infinity;
    this.pendingSay = -1;
    this.announce = "";
    this.skipped = false;
  }

  /** Take run i from the stream (runs are taken in index order). */
  private take(i: number) {
    if (i < FAN_RUNS) {
      const run = this.runs.subarray(i * RUN_POINTS, (i + 1) * RUN_POINTS);
      this.source.next(run, this.blocks.subarray(i * RUN_YEARS, (i + 1) * RUN_YEARS));
      for (let y = 1; y <= RUN_YEARS; y++) this.yearly[i * RUN_YEARS + y - 1] = run[12 * y];
      yearlyUnits(run, 1, this.units.subarray(i * YEAR_POINTS, (i + 1) * YEAR_POINTS));
    } else {
      this.source.nextYears(this.yearly, i * RUN_YEARS);
    }
  }

  /** Count run i. */
  private land(i: number) {
    const base = i * RUN_YEARS;
    const ending = this.yearly[base + RUN_YEARS - 1];
    this.endings[i] = ending;
    this.bands[bandOf(ending)] += 1;
    for (let c = 0; c < FIELD_COLUMNS; c++) {
      const b = densityBin(this.yearly[base + 2 * c + 1]);
      if (b >= 0) this.hist[c * DENSITY_BINS + b] += 1;
    }
  }

  private checkpoint(n: number) {
    const sorted = this.endings.slice(0, n).sort();
    this.figures = {
      n,
      p10: quantileOfSorted(sorted, 0.1),
      p50: quantileOfSorted(sorted, 0.5),
      p90: quantileOfSorted(sorted, 0.9),
    };
  }

  /** Take and count every run due by `t`, and update what the sentence says. */
  private advance(before: Phase) {
    const p = this.profile;
    const launchTo = Math.max(launchedAt(p, this.t), landedAt(p, this.t));
    while (this.launched < launchTo) this.take(this.launched++);
    const landTo = landedAt(p, this.t);
    let changed = false;
    while (this.landed < landTo) {
      const i = this.landed++;
      this.land(i);
      changed = true;
      if ((FIGURE_CHECKPOINTS as readonly number[]).includes(this.landed)) this.checkpoint(this.landed);
      if (i < FAN_RUNS && p.ochre[i]) this.pendingSay = i;
    }
    if (this.t >= p.finishStart && !this.medians) this.computeMedians();
    this.say();
    const phase = this.phase;
    if (phase === "rest" && before !== "rest" && this.asked && this.figures)
      this.announce = `Finished 10,000 runs. The middle one ends at ${money(this.figures.p50)}.`;
    if (phase !== before) this.emit(true);
    else if (changed || this.saying.kind === "drawing") this.emit();
  }

  private say() {
    const p = this.profile;
    const phase = this.phase;
    if (phase === "rest") {
      this.saying = { kind: "rest", median: this.figures?.p50 ?? 0 };
      return;
    }
    if (phase === "finishing") {
      // After Skip the sentence goes straight to the result (the figures are final already).
      this.saying = this.skipped && this.figures ? { kind: "rest", median: this.figures.p50 } : { kind: "sorting" };
      return;
    }
    if (this.landed > FAN_RUNS) {
      this.saying = { kind: "counting" };
      return;
    }
    if (this.landed === 0) {
      if (this.launched === 0) {
        this.saying = { kind: "ready" };
        return;
      }
      // Run 1 in flight: the year its pen is drawing (200ms each on the first run).
      const year = Math.min(RUN_YEARS, Math.floor(penProgress(p, 0, this.t) * RUN_YEARS) + 1);
      const replay = FIRST_YEAR + this.blocks[year - 1];
      const s = this.saying;
      if (s.kind !== "drawing" || s.year !== year) this.saying = { kind: "drawing", year, replay };
      return;
    }
    // Acts 2 and 3: the newest ochre run that landed, at most every SAY_EVERY.
    if (this.pendingSay >= 0 && (this.t - this.saidAt >= SAY_EVERY || this.pendingSay === 0)) {
      const i = this.pendingSay;
      this.pendingSay = -1;
      this.saidAt = this.t;
      const years = Array.from(this.blocks.subarray(i * RUN_YEARS, i * RUN_YEARS + 3), (k) => FIRST_YEAR + k);
      this.saying = { kind: "landed", run: i + 1, years, ending: this.endings[i] };
    }
  }

  private computeMedians() {
    const m = new Float64Array(RUN_YEARS + 1);
    m[0] = 1;
    const col = this.column;
    for (let y = 1; y <= RUN_YEARS; y++) {
      for (let r = 0; r < RUNS; r++) col[r] = this.yearly[r * RUN_YEARS + y - 1];
      col.sort();
      m[y] = quantileOfSorted(col, 0.5);
    }
    this.medians = m;
  }

  /** Take and count every remaining run now (Skip, reduced motion). */
  private drain() {
    while (this.launched < RUNS) this.take(this.launched++);
    while (this.landed < RUNS) this.land(this.landed++);
    this.checkpoint(RUNS);
    this.pendingSay = -1;
  }

  /** Straight to the finished state, without motion. */
  private complete() {
    this.drain();
    this.started = true;
    this.t = this.profile.total;
    this.computeMedians();
    this.say();
  }

  /* ---------------------------------------------------------------- the visitor's control */

  /** "Skip to the end": the remaining runs are computed in this frame and only the finish plays. */
  skip() {
    if (this.phase === "rest" || this.phase === "finishing") return;
    if (this.phase === "running") this.views.forEach((v) => v.beforeSkip());
    this.asked = true;
    this.skipped = true;
    this.started = true;
    this.drain();
    this.t = Math.max(this.t, this.profile.finishStart);
    this.computeMedians();
    this.say();
    this.emit(true);
    this.kick();
  }

  /** "Run again": a new seed; the old fan fades out while the new first pen starts (at once under reduced motion). */
  runAgain() {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    this.newSimulation(seed, this.phoneProfile() ? "phoneAgain" : "again");
    this.asked = true;
    this.started = true;
    if (this.reduced) {
      this.complete();
      this.announce = `Finished 10,000 runs. The middle one ends at ${money(this.figures!.p50)}.`;
    }
    this.views.forEach((v) => v.reset(!this.reduced));
    this.last = null;
    this.emit(true);
    this.kick();
  }

  /* ---------------------------------------------------------------- reading */

  /** The value of drawn run i at month m. */
  value(i: number, m: number) {
    return this.runs[i * RUN_POINTS + m];
  }
  /** Where drawn run i ends. */
  ending(i: number) {
    return this.runs[i * RUN_POINTS + RUN_MONTHS];
  }
}

let shared: FanStore | null = null;
/** The page's simulation, created on first use (client only). It lives for the page load, so returning to Home
 *  shows the same run, finished or continuing. */
export function fanStore(): FanStore {
  if (!shared) shared = new FanStore();
  return shared;
}
