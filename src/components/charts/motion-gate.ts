/**
 * MotionGate: lets a chart draw its first frame with no motion, then hands motion back.
 *
 * Liveline (0.0.7) has no prop for "start settled": a fresh instance fades its series in from grey, eases its
 * range, window and pause state, and only skips all of that under prefers-reduced-motion, which it reads once
 * per instance from window.matchMedia in a mount effect and then follows through the query's "change" event.
 *
 * The gate stands in for that query. While a chart mounts (from the parent's layout effect until its first
 * frames are painted, a few frames; long enough to cover React re-running mount effects in development),
 * window.matchMedia returns the gate's query object for the reduced-motion query. Its `matches` is true while the gate is held,
 * so Liveline's first painted frame is the finished chart (coloured, in range, held). A few frames later the
 * gate releases and fires "change" with the visitor's real preference, so Play and Replay animate as before.
 * Every other query, and every call outside that window, goes to the browser untouched.
 *
 * The chart's clock (./liveline-clock.ts) reads `gate.matches` too, so it mirrors Liveline exactly.
 */

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

type Listener = (e: { matches: boolean; media: string }) => void;

/** The browser's own matchMedia, captured before any gate patches it. */
const nativeMatchMedia: ((q: string) => MediaQueryList) | null =
  typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia.bind(window) : null;

/** Reduced-motion preference read from the browser directly (never from a gate). */
export function prefersReducedMotion(): boolean {
  return nativeMatchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
}

export function subscribeReducedMotion(onChange: () => void): () => void {
  const mql = nativeMatchMedia?.(REDUCED_MOTION_QUERY);
  if (!mql) return () => {};
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

export class MotionGate {
  private holds = 0;
  private listeners = new Set<Listener>();
  private unsubscribe: (() => void) | null = null;

  /** True while a hold is active: Liveline and the clock run without motion. */
  get snapping() {
    return this.holds > 0;
  }

  /** What the stand-in query reports: held, or the visitor asks for reduced motion. */
  get matches() {
    return this.snapping || prefersReducedMotion();
  }

  private emit = () => {
    const e = { matches: this.matches, media: REDUCED_MOTION_QUERY };
    this.listeners.forEach((fn) => fn(e));
  };

  /** The MediaQueryList-shaped object Liveline receives. */
  private query(): MediaQueryList {
    if (!this.unsubscribe) this.unsubscribe = subscribeReducedMotion(this.emit);
    const isMatch = () => this.matches;
    return {
      get matches() {
        return isMatch();
      },
      media: REDUCED_MOTION_QUERY,
      onchange: null,
      addEventListener: (_type: string, fn: Listener) => this.listeners.add(fn),
      removeEventListener: (_type: string, fn: Listener) => this.listeners.delete(fn),
      addListener: (fn: Listener) => this.listeners.add(fn),
      removeListener: (fn: Listener) => this.listeners.delete(fn),
      dispatchEvent: () => true,
    } as unknown as MediaQueryList;
  }

  /** Hold (no motion). Call in a layout effect, before the Liveline instances mount. */
  hold() {
    this.holds += 1;
    if (this.holds === 1) this.emit();
    install(this);
  }

  /**
   * Call in the passive effect of the same commit: releases the hold (and stops answering matchMedia) once
   * the first frames have been painted. Returns a cleanup that releases at once.
   */
  releaseAfterPaint(frames = 3): () => void {
    let left = frames;
    let raf = 0;
    let done = false;
    const release = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      this.holds = Math.max(0, this.holds - 1);
      if (this.holds === 0) {
        uninstall(this);
        this.emit();
      }
    };
    const tick = () => {
      left -= 1;
      if (left <= 0) release();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return release;
  }

  dispose() {
    uninstall(this);
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.listeners.clear();
  }

  /** @internal */
  static queryFor(gate: MotionGate) {
    return gate.query();
  }
}

/* ---------- the window.matchMedia stand-in, active only while some gate is mounting */

const mounting: MotionGate[] = [];
let patched: typeof window.matchMedia | null = null;

function install(gate: MotionGate) {
  if (typeof window === "undefined" || !nativeMatchMedia) return;
  if (!mounting.includes(gate)) mounting.push(gate);
  if (patched) return;
  patched = window.matchMedia;
  window.matchMedia = ((q: string) => {
    const g = mounting.at(-1);
    if (g && q.replace(/\s+/g, " ").trim() === REDUCED_MOTION_QUERY) return MotionGate.queryFor(g);
    return nativeMatchMedia(q);
  }) as typeof window.matchMedia;
}

function uninstall(gate: MotionGate) {
  const i = mounting.indexOf(gate);
  if (i >= 0) mounting.splice(i, 1);
  if (mounting.length === 0 && patched) {
    window.matchMedia = patched;
    patched = null;
  }
}
