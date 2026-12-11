/**
 * The Home fan's schedule: when each of the 10,000 runs is launched (its pen leaves $1) and lands (it is counted),
 * and every other time and easing of the run. Pure data and functions, no DOM, no React, no path aliases: Node
 * imports this file in scripts/check-montecarlo.mjs, which checks every profile.
 *
 * All times are schedule seconds on the store's one clock. PACE scales the whole schedule (2 = twice as slow).
 *
 * Acts, first run on desktop (17.8s):
 *   0 Ready          0.0 to 0.5   the ochre point fades in at $1
 *   1 The first run  0.5 to 4.5   one pen, 4.0s (200ms per replayed year)
 *     rest           4.5 to 5.0
 *   2 Nine more      5.0 to 8.4   runs 2 to 10, 1.8s pens, run 2 lands at 6.8, then one every 0.2s
 *     rest           8.4 to 9.0   no landings (act 3's first pens are already out)
 *   3 The first 600  9.0 to 14.0  25 at 10.0, 50 at 10.8, 100 at 11.6, 250 at 12.6, 600 at 14.0
 *   4 The rest       14.0 to 16.6 1,000 at 14.6, 2,500 at 15.3, 5,000 at 15.9, 10,000 at 16.6; counted, not drawn
 *   5 Finish         16.6 to 17.8 sort, the finished ramp cross-fades in (0.6s), the median is drawn (0.9s from 0.3s)
 *
 * Act 3's landing times follow a monotone cubic (Fritsch-Carlson) through its knots in run number, so the landing
 * rate rises smoothly instead of jumping at each knot (a log-linear curve puts about 190 pens in flight at the end
 * of act 3; this one 167; `cap` in each profile is asserted by the check script). Act 4 is log-linear between its
 * knots. A run's
 * pen takes `pen(n)`: 4.0s for run 1, 1.8s for runs 2 to 10, then from 1.4s at run 11 down to 0.6s at run 600,
 * linear in log n, never under 0.5s; runs after 600 have no pen (launch = landing).
 */

const PACE = 1;

/** Runs in a simulation, and how many of them are drawn. Kept here (not imported) so the file stands alone. */
const TOTAL_RUNS = 10_000;
const DRAWN_RUNS = 600;

/** Every count at which the system takes stock (figures, the settled lines' alpha). */
export const CHECKPOINTS = [10, 25, 50, 100, 250, 600, 1_000, 2_500, 5_000, 10_000] as const;
/** The end figures appear at the first of these and change only at them. */
export const FIGURE_CHECKPOINTS = CHECKPOINTS.filter((c) => c >= 25);
/** The settled lines' alpha steps down at these counts: 0.55 up to 10 runs, then 0.40, 0.30, 0.22, 0.15, 0.10. */
const STEP_AT = [10, 25, 50, 100, 250] as const;
const STEP_ALPHA = [0.55, 0.4, 0.3, 0.22, 0.15, 0.1] as const;
/** The settled alpha level after `landed` runs (0 to 5). */
export const stepLevel = (landed: number) => STEP_AT.filter((c) => landed >= c).length;
export const stepAlpha = (level: number) => STEP_ALPHA[Math.max(0, Math.min(STEP_ALPHA.length - 1, level))];

/** Seconds a landed line takes to dry from pen to settled ink, and a rug tick from ochre to ink. */
export const DRY = 0.5 * PACE;
/** Run again: the old fan and figures fade out over this while the new first pen starts. */
export const LEAVE = 0.4 * PACE;
/** Skip: the pens and drying lines fade out over this (wall-clock ms). */
export const SKIP_FADE_MS = 200;
/** Act 5: the median stroke's delay and length (the finished ramp cross-fades in over 600ms, as every rebuild in fan-view.ts). */
export const MEDIAN_DELAY = 0.3 * PACE;
export const MEDIAN_DRAW = 0.9 * PACE;
const FINISH = 1.2;
/** The sentence changes at most this often on landings (acts 2 and 3). */
export const SAY_EVERY = 0.5 * PACE;
/** No pen is ever shorter: no line appears whole. */
export const MIN_PEN = 0.5;

export type ProfileName = "first" | "again" | "phoneFirst" | "phoneAgain";

type Params = {
  ready: number;
  run1: number;
  rest1: number;
  act2: number;
  act2Pen: number;
  rest2: number;
  act3: number;
  act3Pen: readonly [number, number];
  /** Act 3's knots as (run number, fraction of the act). */
  act3Knots: readonly (readonly [number, number])[];
  act4: number;
  /** Most pens in flight at once (asserted by the check script). */
  cap: number;
};

/** Act 3's knots for the first run on desktop, from the table: 25 at 1.0s, 50 at 1.8s, 100 at 2.6s, 250 at 3.6s. */
const TABLE_KNOTS: readonly (readonly [number, number])[] = [
  [10, 0],
  [25, 0.2],
  [50, 0.36],
  [100, 0.52],
  [250, 0.72],
  [600, 1],
];
/** The shorter runs give the end of act 3 more of their time, so the pens in flight stay under the cap. */
const EVEN_KNOTS: readonly (readonly [number, number])[] = [
  [10, 0],
  [25, 0.12],
  [50, 0.22],
  [100, 0.34],
  [250, 0.56],
  [600, 1],
];

/** Phones: a cap of 60 pens in flight with 0.5s pens allows at most 120 landings a second, so act 3 lands at a
 *  nearly even rate over a longer act. */
const PHONE_KNOTS: readonly (readonly [number, number])[] = [
  [10, 0],
  [25, 0.05],
  [50, 0.1],
  [100, 0.19],
  [250, 0.46],
  [600, 1],
];

const PARAMS: Record<ProfileName, Params> = {
  first: { ready: 0.5, run1: 4.0, rest1: 0.5, act2: 3.4, act2Pen: 1.8, rest2: 0.6, act3: 5.0, act3Pen: [1.4, 0.6], act3Knots: TABLE_KNOTS, act4: 2.6, cap: 170 },
  again: { ready: 0.1, run1: 2.0, rest1: 0.2, act2: 2.0, act2Pen: 1.0, rest2: 0.2, act3: 3.0, act3Pen: [0.7, 0.5], act3Knots: EVEN_KNOTS, act4: 1.6, cap: 140 },
  phoneFirst: { ready: 0.3, run1: 2.8, rest1: 0.3, act2: 2.0, act2Pen: 1.2, rest2: 0.3, act3: 6.4, act3Pen: [0.6, 0.5], act3Knots: PHONE_KNOTS, act4: 0.7, cap: 60 },
  phoneAgain: { ready: 0.1, run1: 1.2, rest1: 0.1, act2: 1.0, act2Pen: 0.6, rest2: 0.1, act3: 5.6, act3Pen: [0.55, 0.5], act3Knots: PHONE_KNOTS, act4: 0.3, cap: 60 },
};

/** Act 4's knots, the same way. */
const ACT4_KNOTS: readonly (readonly [number, number])[] = [
  [600, 0],
  [1_000, 0.6 / 2.6],
  [2_500, 1.3 / 2.6],
  [5_000, 1.9 / 2.6],
  [10_000, 1],
];

export type Profile = {
  name: ProfileName;
  /** Run 1's launch (the end of act 0). */
  ready: number;
  /** Start of act 5 (all 10,000 landed) and the end of the run (rest from here). */
  finishStart: number;
  total: number;
  cap: number;
  /** Landing and launch time of run i (0-based, run number i + 1), both non-decreasing. */
  land: Float64Array;
  launch: Float64Array;
  /** Pen duration of run i (0 after the drawn runs). */
  pen: Float64Array;
  /** Drawn in ochre: runs 1 to 10, then one at a time (the next run launched after the last ochre one lands). */
  ochre: Uint8Array;
};

/** Fritsch-Carlson monotone cubic through (x, y) knots, evaluated at x. */
function monotone(knots: readonly (readonly [number, number])[], x: number): number {
  const n = knots.length;
  const d = knots.slice(1).map(([x1, y1], i) => (y1 - knots[i][1]) / (x1 - knots[i][0]));
  const m = knots.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    const a = d[i - 1];
    const b = d[i];
    return a * b <= 0 ? 0 : 2 / (1 / a + 1 / b);
  });
  let i = 0;
  while (i < n - 2 && x > knots[i + 1][0]) i++;
  const [x0, y0] = knots[i];
  const [x1, y1] = knots[i + 1];
  const h = x1 - x0;
  const s = (x - x0) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * h * m[i + 1];
}

/** Log-linear interpolation of (run number, time) knots. */
function logLinear(knots: readonly (readonly [number, number])[], x: number): number {
  let i = 0;
  while (i < knots.length - 2 && x > knots[i + 1][0]) i++;
  const [x0, y0] = knots[i];
  const [x1, y1] = knots[i + 1];
  return y0 + ((Math.log(x) - Math.log(x0)) / (Math.log(x1) - Math.log(x0))) * (y1 - y0);
}

function build(name: ProfileName): Profile {
  const p = PARAMS[name];
  const s = (v: number) => v * PACE;
  const ready = s(p.ready);
  const land1 = ready + s(p.run1);
  const act2Start = land1 + s(p.rest1);
  const act2End = act2Start + s(p.act2);
  const act3Start = act2End + s(p.rest2);
  const act3End = act3Start + s(p.act3);
  const act4End = act3End + s(p.act4);
  const total = act4End + s(FINISH);
  const run2 = act2Start + s(p.act2Pen);
  const act3 = p.act3Knots.map(([n, f]) => [n, act3Start + f * s(p.act3)] as const);
  const act4 = ACT4_KNOTS.map(([n, f]) => [n, act3End + f * s(p.act4)] as const);
  const [penA, penB] = p.act3Pen;
  const land = new Float64Array(TOTAL_RUNS);
  const pen = new Float64Array(TOTAL_RUNS);
  const launch = new Float64Array(TOTAL_RUNS);
  for (let i = 0; i < TOTAL_RUNS; i++) {
    const n = i + 1;
    if (n === 1) {
      land[i] = land1;
      pen[i] = s(p.run1);
    } else if (n <= 10) {
      land[i] = run2 + ((n - 2) / 8) * (act2End - run2);
      pen[i] = s(p.act2Pen);
    } else if (n <= DRAWN_RUNS) {
      land[i] = monotone(act3, n);
      const f = (Math.log(n) - Math.log(11)) / (Math.log(DRAWN_RUNS) - Math.log(11));
      pen[i] = Math.max(MIN_PEN, s(penA + (penB - penA) * f));
    } else {
      land[i] = logLinear(act4, n);
      pen[i] = 0;
    }
    launch[i] = land[i] - pen[i];
  }
  const ochre = new Uint8Array(DRAWN_RUNS);
  let lastOchre = -1;
  for (let i = 0; i < DRAWN_RUNS; i++) {
    if (i < 10 || launch[i] >= land[lastOchre]) {
      ochre[i] = 1;
      lastOchre = i;
    }
  }
  return { name, ready, finishStart: act4End, total, cap: p.cap, land, launch, pen, ochre };
}

const cache = new Map<ProfileName, Profile>();
export function profile(name: ProfileName): Profile {
  let p = cache.get(name);
  if (!p) {
    p = build(name);
    cache.set(name, p);
  }
  return p;
}

/** How many values of a non-decreasing array are at most t. */
function countAtMost(a: Float64Array, t: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
/** Runs landed (counted) by time t. */
export const landedAt = (p: Profile, t: number) => countAtMost(p.land, t);
/** Runs launched (taken from the stream) by time t. */
export const launchedAt = (p: Profile, t: number) => countAtMost(p.launch, t);
/** Most pens in flight at any time, sampled at every launch. */
export function maxInFlight(p: Profile): number {
  let most = 0;
  for (let i = 0; i < DRAWN_RUNS; i++) most = Math.max(most, launchedAt(p, p.launch[i]) - landedAt(p, p.launch[i]));
  return most;
}

/* ------------------------------------------------------------------ easings */

/** Run 1: ease-in-out sine, a gentle start, a steady hand, a gentle arrival. Also the median stroke. */
export const easeSine = (x: number) => -(Math.cos(Math.PI * Math.min(1, Math.max(0, x))) - 1) / 2;
/** Runs 2 to 600 and the drying: ease-out cubic, leaving $1 with purpose and slowing into the bar. */
export const easeCubic = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** Pen progress (0 to 1) of run i at time t. */
export function penProgress(p: Profile, i: number, t: number): number {
  const x = (t - p.launch[i]) / p.pen[i];
  return i === 0 ? easeSine(x) : easeCubic(x);
}

/** Strength of what is counted but not drawn (the density field, the bar's gradient): 0 until 600 runs, then rising
 *  with c(n) = min(1, n / 10,000)^0.5, rescaled so it starts from 0 at 600 and reaches 1 at 10,000. */
const C600 = Math.sqrt(DRAWN_RUNS / TOTAL_RUNS);
export const depth = (landed: number) =>
  landed <= DRAWN_RUNS ? 0 : (Math.sqrt(Math.min(1, landed / TOTAL_RUNS)) - C600) / (1 - C600);
