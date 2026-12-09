/**
 * LivelineClock: a mirror of Liveline's internal time base, so recorded or simulated data can be shown on its
 * "now"-anchored axis, paused, resumed and held without ever drifting.
 *
 * Liveline (0.0.7, useLivelineEngine) draws the right edge of the chart at
 *     nowL = Date.now()/1000 − debt
 * and, every frame (dt clamped to 50 ms):
 *     pp   = lerp(pp, paused ? 1 : 0, 0.12, dt)            pause progress (snaps under reduced motion)
 *     debt += dt × pp                                      time spent paused
 *     if (!paused) debt = lerp(debt, 0, debt > 10 ? 0.22 : 0.08, dt)   "resume catches up"
 * So pausing freezes the axis after a short ease, and resuming scrolls the axis forward through all the time
 * that passed while paused. That catch-up is right for a ticker, wrong for a replay or a simulation that should
 * resume where it stopped.
 *
 * The clock runs the same equations and keeps a playback position `e` (seconds of data time revealed).
 * Every point is drawn at  time = anchor + its own offset, with  anchor = Date.now()/1000 − debt − e.
 * While playing or paused the anchor is constant; during a catch-up it moves exactly as much as Liveline's
 * axis does, so the data stays put while the axis catches up. Points are given to Liveline as objects whose
 * `time` is a getter reading the anchor (see `clockPoint`), so the anchor used in a frame is the one
 * computed in that same frame (no React render in between).
 *
 * Tab hidden or frame gaps over 250 ms: Liveline stops drawing while hidden but its axis still jumps to the
 * wall clock on return. The clock does not advance `e` through such a gap, so the anchor absorbs it: playback
 * resumes where it was.
 */

const PAUSE_SPEED = 0.12; // PAUSE_PROGRESS_SPEED
const CATCHUP = 0.08; // PAUSE_CATCHUP_SPEED
const CATCHUP_FAST = 0.22; // PAUSE_CATCHUP_SPEED_FAST
const MAX_DT = 50; // MAX_DELTA_MS
const GAP_MS = 250;

/** Seconds of axis travel between setting `paused` and the axis stopping (∫(1 − pp) dt, pp from 0). */
export const PAUSE_EASE_SECONDS = -16.67 / 1000 / Math.log(1 - PAUSE_SPEED); // ≈ 0.1304

function lerp(current: number, target: number, speed: number, dt: number) {
  const factor = 1 - Math.pow(1 - speed, dt / 16.67);
  return current + (target - current) * factor;
}

export class LivelineClock {
  /** Playback position: seconds of data time revealed. */
  e = 0;
  private pp = 0;
  private debt = 0;
  private paused = true;
  private mounted = false;
  private last: number | null = null;
  private cached: { now: number; anchor: number } | null = null;
  reduced = false;
  /** Reports Liveline's no-motion state (reduced motion, or a MotionGate holding a fresh chart still). */
  private noMotion: () => boolean = () => this.reduced;

  /** Liveline snaps its pause ease under prefers-reduced-motion; mirror that. */
  setReducedMotion(reduced: boolean) {
    this.reduced = reduced;
  }

  /** Follow a MotionGate: while it reports no motion, the clock snaps exactly as Liveline does. */
  follow(noMotion: () => boolean) {
    this.noMotion = () => this.reduced || noMotion();
  }

  /** A fresh Liveline instance mounted (its pp and debt start at 0). */
  mount(paused: boolean) {
    this.mounted = true;
    this.pp = 0;
    this.debt = 0;
    this.paused = paused;
    this.last = null;
    this.cached = null;
  }

  unmount() {
    this.mounted = false;
    this.pp = 0;
    this.debt = 0;
    this.last = null;
    this.cached = null;
  }

  /** Call when the `paused` prop Liveline sees changes (in a layout effect, so both switch in the same frame). */
  setPaused(paused: boolean) {
    this.step();
    this.paused = paused;
  }

  isPaused() {
    return this.paused;
  }

  /** Jump the playback position (on replay or remount). */
  seek(e: number) {
    this.step();
    this.e = e;
    this.cached = null;
  }

  /** True while Liveline is scrolling forward to catch up after a resume. */
  catchingUp() {
    return this.mounted && !this.paused && this.debt > 0;
  }

  /** True once nothing moves any more: paused, eased in, no debt to repay. */
  settled() {
    return !this.mounted || (this.paused && this.pp === 1);
  }

  /** Advance to `now` (performance.now()). Idempotent within ~1 ms, so many callers per frame are fine. */
  step(now = performance.now()) {
    if (this.last === null) {
      this.last = now;
      this.cached = null;
      return;
    }
    const real = now - this.last;
    // One step per frame: every point read in the same frame sees the same anchor.
    if (real < 4) return;
    this.last = now;
    this.cached = null;
    const dt = Math.min(real, MAX_DT);
    if (!this.mounted) {
      // No Liveline to mirror: data time simply runs while playing.
      if (!this.paused) this.e += (real > GAP_MS ? dt : real) / 1000;
      return;
    }
    const target = this.paused ? 1 : 0;
    this.pp = this.noMotion() ? target : lerp(this.pp, target, PAUSE_SPEED, dt);
    if (this.pp < 0.005) this.pp = 0;
    if (this.pp > 0.995) this.pp = 1;
    // Liveline's axis advances (real − dt·pp) this frame before catch-up: `real` while playing, only the
    // clamp overflow (real − 50 ms) of a long frame while paused. Playback takes the (1 − pp) share of that;
    // the rest (long frames while paused, gaps) goes into the anchor, so held data stays glued to the axis.
    this.e += ((real > GAP_MS ? dt : real) * (1 - this.pp)) / 1000;
    this.debt += (dt / 1000) * this.pp;
    if (!this.paused && this.debt > 1e-3) {
      this.debt = lerp(this.debt, 0, this.debt > 10 ? CATCHUP_FAST : CATCHUP, dt);
      if (this.debt < 0.01) this.debt = 0;
    }
  }

  /** Liveline's current right edge, nowL (seconds). */
  now() {
    return this.frame().now;
  }

  /** Time origin for data: a point at offset r (seconds) is drawn at anchor + r. */
  anchor() {
    return this.frame().anchor;
  }

  private frame() {
    this.step();
    if (!this.cached) {
      const now = Date.now() / 1000 - this.debt;
      this.cached = { now, anchor: now - this.e };
    }
    return this.cached;
  }
}

/** A Liveline point whose time follows the clock: { time: clock.anchor() + offset, value }. */
export function clockPoint(clock: LivelineClock, offset: number, value: number) {
  return {
    get time() {
      return clock.anchor() + offset;
    },
    value,
  };
}
