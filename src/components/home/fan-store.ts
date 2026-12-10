import { prefersReducedMotion, subscribeReducedMotion } from "@/components/charts/motion-gate";
import { FAN_RUNS, POOL_START, RUN_MONTHS, RUN_POINTS, RUN_YEARS } from "@/lib/montecarlo";

import { setFanOnScreen } from "./ambient";
import { YEAR_POINTS, firstFan, yearlyUnits } from "./fan-geometry";

/**
 * The fan's one simulation and one clock, shared by every view of it on the page (the hero, the explorer).
 *
 * - Clock: `simT` in simulated seconds, one simulated year per second, so a run takes 20 seconds. Each frame adds
 *   min(dt, 100ms) * speed; `speed` eases 1 to 0 over 200ms on Pause and back on Resume. Nothing counts frames.
 *   Runs completed = floor(simT / 20).
 * - The page starts from the seed's first POOL_START runs (10,000): the last FAN_RUNS (600) in a ring
 *   (Float32Array(600 * 241)) with their yearly SVG units, endings and run numbers, and every run's ending in `pool`
 *   (the density bar counts them; it grows by one ending per landing, 8 bytes, about 1.4 KB an hour). The run in
 *   progress is one Float32Array(241).
 * - One requestAnimationFrame loop drives every view. It runs while the clock runs (not paused, not reduced motion,
 *   tab visible, some view on screen) or while a view has work (a buffer to build, a cross-fade, a redraw). Otherwise
 *   no frame callback is pending at all; restarting takes dt = 0 for the first frame, so the clock never jumps.
 */

export interface FanViewLike {
  /** True while the view is on screen. */
  readonly inView: boolean;
  /** True once its first picture is up (the clock waits for it, so the still and the first frame agree). */
  readonly ready: boolean;
  /** Advance the view's own work (buffer slices, cross-fades) and draw. Returns true if it needs another frame. */
  frame(now: number): boolean;
  /** A run has landed (already in the ring); `landed` is its monthly path, kept for this call only. */
  landed(landed: Float32Array): void;
  /** Colours changed (the theme flipped): rebuild now, before the next paint. */
  recolour(): void;
}

const RUN_SECONDS = RUN_YEARS;
const PAUSE_MS = 200;

export class FanStore {
  /** The ring of stored runs: slot s holds run `ids[s]`; `head` is the oldest slot. */
  readonly runs: Float32Array;
  readonly units: Float64Array;
  readonly endings = new Float32Array(FAN_RUNS);
  readonly ids = new Int32Array(FAN_RUNS);
  head = 0;
  /** The run in progress and its number. */
  readonly current = new Float32Array(RUN_POINTS);
  currentId = POOL_START;
  /** Every finished run's ending, run 0 first; `poolSize` of them are set. */
  pool: Float64Array;
  poolSize = POOL_START;
  /** Bumped on every landing, so React readers can recompute. */
  version = 0;

  simT = 0;
  speed = 1;
  paused = false;
  reduced = false;

  private source: ReturnType<typeof firstFan>["source"];
  private views = new Set<FanViewLike>();
  private listeners = new Set<() => void>();
  private raf = 0;
  private last: number | null = null;
  private hidden = false;

  constructor() {
    const { runs, units, endings, source } = firstFan();
    // The ring starts as the still frame's runs (9,400 to 9,999), then the stream continues at run 10,000.
    this.runs = runs.slice();
    this.units = units.slice();
    this.pool = new Float64Array(POOL_START + 1024);
    this.pool.set(endings);
    this.source = source;
    for (let r = 0; r < FAN_RUNS; r++) {
      this.ids[r] = POOL_START - FAN_RUNS + r;
      this.endings[r] = this.runs[r * RUN_POINTS + RUN_MONTHS];
    }
    this.source.next(this.current);
    this.reduced = prefersReducedMotion();
    this.hidden = document.visibilityState === "hidden";
    const onVisibility = () => {
      this.hidden = document.visibilityState === "hidden";
      // Hidden: cancel the loop outright, so the first frame back starts from dt = 0 (same month, no jump).
      if (this.hidden) this.stop();
      else this.kick();
    };
    // The simulation lives for the page load, so these listeners are never removed.
    document.addEventListener("visibilitychange", onVisibility);
    subscribeReducedMotion(() => {
        this.reduced = prefersReducedMotion();
        this.speed = this.reduced || this.paused ? 0 : 1;
        this.views.forEach((v) => v.recolour());
        this.emit();
        this.kick();
    });
    if (this.reduced) this.speed = 0;
    // Theme: redraw synchronously when data-theme flips (a microtask after the attribute changes, so inside a
    // view transition's update callback the new snapshot already has the new colours).
    const mo = new MutationObserver(() => this.views.forEach((v) => v.recolour()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  /** Month of the run in progress, fractional (0 to 240). */
  get month() {
    return ((this.simT % RUN_SECONDS) / RUN_SECONDS) * RUN_MONTHS;
  }
  get completed() {
    return Math.floor(this.simT / RUN_SECONDS);
  }
  /** Age of the run in `slot`, 0 for the oldest. */
  ageOf(slot: number) {
    return (slot - this.head + FAN_RUNS) % FAN_RUNS;
  }
  /** The slot holding run `id`, or -1 when it is no longer drawn. */
  slotOf(id: number) {
    const oldest = this.ids[this.head];
    if (id < oldest || id >= oldest + FAN_RUNS) return -1;
    return (this.head + (id - oldest)) % FAN_RUNS;
  }
  value(slot: number, month: number) {
    return this.runs[slot * RUN_POINTS + month];
  }

  /** Some ready view is on screen (the background candles hold still meanwhile, see ambient.ts). */
  get anyInView() {
    for (const v of this.views) if (v.inView && v.ready) return true;
    return false;
  }

  /** Is the clock moving (or still slowing down)? */
  private get clockRunning() {
    if (this.reduced || this.hidden) return false;
    if (!this.anyInView) return false;
    return !this.paused || this.speed > 0;
  }

  attach(view: FanViewLike) {
    this.views.add(view);
    this.kick();
    return () => {
      this.views.delete(view);
      setFanOnScreen(this.anyInView);
      if (this.views.size === 0) this.stop();
    };
  }

  /** React subscription (useSyncExternalStore): landings, pause and reduced-motion changes. */
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  private emit() {
    this.version += 1;
    this.listeners.forEach((fn) => fn());
  }

  setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    this.emit();
    this.kick();
  }

  /** Ask for a frame (a view needs a redraw, or the clock may run again). */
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
    setFanOnScreen(this.anyInView);
    const running = this.clockRunning;
    if (running) {
      const dt = this.last === null ? 0 : Math.min(now - this.last, 100);
      this.last = now;
      const target = this.paused ? 0 : 1;
      this.speed = target > this.speed ? Math.min(1, this.speed + dt / PAUSE_MS) : Math.max(0, this.speed - dt / PAUSE_MS);
      const before = this.completed;
      this.simT += (dt / 1000) * this.speed;
      for (let k = before; k < this.completed; k++) this.land();
    } else {
      this.last = null;
    }
    let busy = false;
    for (const v of this.views) if (v.frame(now)) busy = true;
    if (this.clockRunning || busy) this.raf = requestAnimationFrame(this.frame);
    else this.last = null;
  };

  /** The run in progress finishes: it replaces the oldest stored run, and the next run starts. */
  private land() {
    const slot = this.head;
    this.runs.set(this.current, slot * RUN_POINTS);
    yearlyUnits(this.current, 1, this.units.subarray(slot * YEAR_POINTS, (slot + 1) * YEAR_POINTS));
    this.endings[slot] = this.current[RUN_MONTHS];
    this.ids[slot] = this.currentId;
    this.head = (this.head + 1) % FAN_RUNS;
    if (this.poolSize === this.pool.length) {
      const grown = new Float64Array(this.pool.length * 2);
      grown.set(this.pool);
      this.pool = grown;
    }
    this.pool[this.poolSize++] = this.current[RUN_MONTHS];
    for (const v of this.views) v.landed(this.current);
    this.currentId += 1;
    this.source.next(this.current);
    this.emit();
  }

}

let shared: FanStore | null = null;
/** The page's simulation, created on first use (client only). It lives for the page load, so returning to Home
 *  continues the same fan. */
export function fanStore(): FanStore {
  if (!shared) shared = new FanStore();
  return shared;
}
