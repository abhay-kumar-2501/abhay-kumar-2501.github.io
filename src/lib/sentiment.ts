/**
 * Typed access to src/data/sentiment.json: the real results of the sentiment study.
 *
 * The numbers are never altered here. Everything below is a pure view of the file: type the rows, turn the
 * decimal years back into calendar dates, slice the windows, rebase, and format. No smoothing, no resampling,
 * no invented rows.
 *
 * Dates. The file stores "decimal, month-uniform" years (see its `source` note):
 *   year + (month - 1 + (day - 0.5) / daysInMonth) / 12
 * `decimalYearToDate` is the exact inverse of that formula (the old site only ever read the month back out of it,
 * `MON[floor(frac * 12)]`; the day here comes from the same formula). Checks: 2025.27361 -> 2025-04-09 (the
 * strategy's drawdown trough), 2024.00403 -> 2024-01-02 (first holdout trading day), 2026.0793 -> 2026-01-30
 * (last holdout day). Dates are UTC midnights; format them with timeZone "UTC" (the helpers below do).
 */
import raw from "@/data/sentiment.json";

/** U+2212 MINUS SIGN. Negative figures always carry it (plan §3), never a hyphen. */
export const MINUS = "−";

/* ------------------------------------------------------------------ dates */

function daysInMonth(year: number, month0: number): number {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

/** Decimal, month-uniform year -> UTC midnight Date (exact inverse of the file's formula). */
export function decimalYearToDate(y: number): Date {
  const year = Math.floor(y);
  const f = (y - year) * 12;
  const month0 = Math.min(11, Math.max(0, Math.floor(f + 1e-9)));
  const dim = daysInMonth(year, month0);
  const day = Math.min(dim, Math.max(1, Math.round((f - month0) * dim + 0.5)));
  return new Date(Date.UTC(year, month0, day));
}

/** Calendar date -> decimal, month-uniform year (the file's own formula). */
export function dateToDecimalYear(d: Date): number {
  const year = d.getUTCFullYear();
  const month0 = d.getUTCMonth();
  return year + (month0 + (d.getUTCDate() - 0.5) / daysInMonth(year, month0)) / 12;
}

/** ISO yyyy-mm-dd of a UTC date. */
export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...opts });
    fmtCache.set(key, f);
  }
  return f;
}

/**
 * Format a UTC date. "long" = "Apr 9, 2025", "month" = "Apr 2025", "short" = "Apr 9 '25" (axis ticks: day,
 * month and a two-digit year, so a tick that is not on the 1st is still read correctly).
 */
export function formatDate(d: Date, style: "long" | "month" | "short" = "long"): string {
  if (style === "month") return fmt({ month: "short", year: "numeric" }).format(d);
  if (style === "short") {
    const md = fmt({ month: "short", day: "numeric" }).format(d);
    return `${md} ’${String(d.getUTCFullYear()).slice(2)}`;
  }
  return fmt({ month: "short", day: "numeric", year: "numeric" }).format(d);
}

/* ---------------------------------------------------------------- numbers */

/**
 * A fraction as a signed percentage with a real minus sign: 0.4709 -> "+47.09%", -0.1295 -> "−12.95%".
 * Zero (after rounding) prints without a sign. `plus: false` drops the "+" (for levels such as accuracy).
 */
export function formatPercent(fraction: number, digits = 2, { plus = true }: { plus?: boolean } = {}): string {
  const s = Math.abs(fraction * 100).toFixed(digits);
  if (Number(s) === 0) return `${s}%`;
  if (fraction < 0) return `${MINUS}${s}%`;
  return plus ? `+${s}%` : `${s}%`;
}

/** Growth of $1 -> change from $1 as a fraction (1.47094 -> 0.47094). */
export function growthToChange(growth: number): number {
  return growth - 1;
}

/** Growth of $1 -> change in percentage points, the unit the charts plot (1.47094 -> 47.094). */
export function growthToPercent(growth: number): number {
  return (growth - 1) * 100;
}

/** A plain number with a real minus sign: -0.47 -> "−0.47". */
export function formatSigned(v: number, digits = 2, { plus = false }: { plus?: boolean } = {}): string {
  const s = Math.abs(v).toFixed(digits);
  if (Number(s) === 0) return s;
  if (v < 0) return `${MINUS}${s}`;
  return plus ? `+${s}` : s;
}

/* ------------------------------------------------------------------- rows */

export type GrowthRow = {
  /** Decimal, month-uniform year exactly as stored. */
  year: number;
  date: Date;
  /** Growth of $1, buy and hold (the S&P 500 benchmark). */
  buyHold: number;
  /** Growth of $1, the sentiment strategy. */
  strategy: number;
  /** True for the holdout's $1 start row at 2024.0 (not a trading day). */
  isStart?: boolean;
};

export type AccuracyRow = { year: number; date: Date; accuracy: number };

type Triple = [number, number, number];

function toGrowthRows(rows: number[][], startYear?: number): GrowthRow[] {
  return rows.map((r) => {
    const [year, buyHold, strategy] = r as Triple;
    const row: GrowthRow = { year, date: decimalYearToDate(year), buyHold, strategy };
    if (startYear !== undefined && year === startYear) row.isStart = true;
    return row;
  });
}

/** Validation 2019-03-15 to 2023-12-29: 295 rows traced from the study's own charts (shapes approximate). */
export const validationRows: readonly GrowthRow[] = toGrowthRows(raw.validation.rows);

/** Holdout 2024-01-02 to 2026-01-30: the $1 start row at 2024.0 plus 522 daily rows (real, compounded). */
export const holdoutRows: readonly GrowthRow[] = toGrowthRows(raw.holdout.rows, 2024);

/** Rolling 60-day directional accuracy over the holdout, from 2024.2379 (once 60 days exist). Fractions. */
export const accuracyRows: readonly AccuracyRow[] = raw.rolling_accuracy.rows.map((r) => {
  const [year, accuracy] = r as [number, number];
  return { year, date: decimalYearToDate(year), accuracy };
});

export const periods = {
  validation: raw.validation.period,
  holdout: raw.holdout.period,
} as const;

/** Provenance note from the data file. */
export const sourceNote: string = raw.source;

/* --------------------------------------------------------------- reported */

/** The report's exact headline figures (fractions). Quote these, not recomputed values, in prose. */
export const reported = {
  validation: raw.validation.reported,
  holdout: raw.holdout.reported,
  accuracy: raw.rolling_accuracy.reported,
} as const;

/* ---------------------------------------------------------------- helpers */

/** Rows whose decimal year is within [from, to] (inclusive). */
export function rowsBetween<T extends { year: number }>(rows: readonly T[], from: number, to: number): T[] {
  return rows.filter((r) => r.year >= from - 1e-9 && r.year <= to + 1e-9);
}

/** Divide both series by their values at `index`, so that row starts at $1. Returns new rows. */
export function rebase(rows: readonly GrowthRow[], index = 0): GrowthRow[] {
  const base = rows[index];
  if (!base) return [];
  return rows.map((r) => ({ ...r, buyHold: r.buyHold / base.buyHold, strategy: r.strategy / base.strategy }));
}

/** Index of the row nearest to `year` (binary search; rows must be sorted by year). */
export function nearestIndex<T extends { year: number }>(rows: readonly T[], year: number): number {
  let lo = 0;
  let hi = rows.length - 1;
  if (hi < 0) return -1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].year < year) lo = mid;
    else hi = mid;
  }
  return Math.abs(rows[lo].year - year) <= Math.abs(rows[hi].year - year) ? lo : hi;
}

export type Drawdown = { peak: GrowthRow; trough: GrowthRow; drawdown: number };

/** Largest peak-to-trough fall of one series. Holdout strategy: −41.08%, peak 2024-08-01, trough 2025-04-09. */
export function maxDrawdown(rows: readonly GrowthRow[], key: "buyHold" | "strategy"): Drawdown | null {
  if (rows.length === 0) return null;
  let peak = rows[0];
  let best: Drawdown = { peak: rows[0], trough: rows[0], drawdown: 0 };
  for (const r of rows) {
    if (r[key] > peak[key]) peak = r;
    const dd = r[key] / peak[key] - 1;
    if (dd < best.drawdown) best = { peak, trough: r, drawdown: dd };
  }
  return best;
}

/** Row with the largest (or smallest) value of `key` in an optional year range. */
export function extremeRow<T extends { year: number }, K extends keyof T>(
  rows: readonly T[],
  key: K,
  kind: "max" | "min",
  from = -Infinity,
  to = Infinity,
): T | null {
  let best: T | null = null;
  for (const r of rows) {
    if (r.year < from || r.year > to) continue;
    if (!best || (kind === "max" ? r[key] > best[key] : r[key] < best[key])) best = r;
  }
  return best;
}

/**
 * Decimate a series for drawing only: per bucket keep the first, the min and the max point (in order), and
 * always keep the first and last rows. End points and every local extreme a bucket can show are preserved;
 * nothing is interpolated. Returns indices into `values`.
 */
export function decimateIndices(values: readonly number[][], buckets: number): number[] {
  const n = values[0]?.length ?? 0;
  if (n <= buckets * 3) return Array.from({ length: n }, (_, i) => i);
  const keep = new Set<number>([0, n - 1]);
  const size = (n - 2) / buckets;
  for (let b = 0; b < buckets; b++) {
    const start = 1 + Math.floor(b * size);
    const end = Math.min(n - 1, 1 + Math.floor((b + 1) * size));
    if (end <= start) continue;
    keep.add(start);
    for (const series of values) {
      let lo = start;
      let hi = start;
      for (let i = start; i < end; i++) {
        if (series[i] < series[lo]) lo = i;
        if (series[i] > series[hi]) hi = i;
      }
      keep.add(lo);
      keep.add(hi);
    }
  }
  return [...keep].sort((a, b) => a - b);
}
