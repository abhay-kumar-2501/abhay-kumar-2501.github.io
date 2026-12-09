/**
 * Dates and number formats for the sentiment study, with no data attached: client components that receive rows as
 * props (Home's Make the call) import this, so the study's JSON stays out of their bundle. `@/lib/sentiment`
 * re-exports all of it. Date convention: see `@/lib/sentiment`.
 */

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

