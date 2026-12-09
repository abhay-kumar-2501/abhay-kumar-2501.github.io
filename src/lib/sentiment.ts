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

/** U+2212 MINUS SIGN. Negative figures always carry it, never a hyphen. The one source for the site. */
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
 * Format a UTC date. "long" = "Apr 9, 2025", "month" = "Apr 2025", "tick" = axis tick: the year on a January
 * tick ("2025"), the short month otherwise ("Jul"), as on every chart on the site.
 */
export function formatDate(d: Date, style: "long" | "month" | "tick" = "long"): string {
  if (style === "month") return fmt({ month: "short", year: "numeric" }).format(d);
  if (style === "tick") return d.getUTCMonth() === 0 ? String(d.getUTCFullYear()) : fmt({ month: "short" }).format(d);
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

/* --------------------------------------------------------------- reported */

/** The report's exact headline figures (fractions). Quote these, not recomputed values, in prose. */
export const reported = {
  validation: raw.validation.reported,
  holdout: raw.holdout.reported,
  accuracy: raw.rolling_accuracy.reported,
} as const;

/* ---------------------------------------------------------------- helpers */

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
