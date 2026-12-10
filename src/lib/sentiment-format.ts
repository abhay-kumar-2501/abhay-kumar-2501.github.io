/**
 * Dates and number formats for the sentiment study, with no data attached: client components that receive rows as
 * props (Home's the strategy guess) import this, so the study's JSON stays out of their bundle. `@/lib/sentiment`
 * re-exports all of it. Date convention: see `@/lib/sentiment`.
 */
import { clamp } from "es-toolkit";

import { MONTHS, MONTHS_LONG } from "./format";

/** U+2212 MINUS SIGN. Negative figures always carry it, never a hyphen. The one source for the site. */
const MINUS = "−";

/* ------------------------------------------------------------------ dates */

function daysInMonth(year: number, month0: number): number {
  return new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
}

/** Decimal, month-uniform year -> UTC midnight Date (exact inverse of the file's formula). */
export function decimalYearToDate(y: number): Date {
  const year = Math.floor(y);
  const f = (y - year) * 12;
  const month0 = clamp(Math.floor(f + 1e-9), 0, 11);
  const dim = daysInMonth(year, month0);
  const day = clamp(Math.round((f - month0) * dim + 0.5), 1, dim);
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

/** Month of a decimal, month-uniform year, without Intl: 2020.21 -> "Mar 2020", or "March 2020" with `long`. */
export function monthLabel(year: number, long = false): string {
  const Y = Math.floor(year);
  return `${(long ? MONTHS_LONG : MONTHS)[Math.min(11, Math.floor((year - Y) * 12))]} ${Y}`;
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

/** A difference of two fractions in percentage points, signed: 0.0512 -> "+5.1 points". */
export const formatPoints = (fraction: number, digits = 1) => `${formatSigned(fraction * 100, digits, { plus: true })} points`;

/** Decimals (0 to 2) a value needs to print exactly (2.5 -> 1), so close axis ticks never print alike ("+1%, +1%"). */
export const decimalsFor = (v: number) => [0, 1].find((d) => Math.abs(Math.round(v * 10 ** d) - v * 10 ** d) < 1e-6) ?? 2;

