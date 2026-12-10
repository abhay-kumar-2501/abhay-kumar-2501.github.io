/**
 * Typed access to src/data/treasury-yields.json: monthly average U.S. Treasury constant-maturity yields
 * (Federal Reserve H.15, series GS1 to GS10 as retrieved from FRED), June 1976 to November 2026, in percent a
 * year, exactly as published. One row per month, one value per maturity. Nothing is smoothed or filled in.
 */
import raw from "@/data/treasury-yields.json";

import { MONTHS_LONG } from "./format";

/** Maturities in years, short to long: the order of every row. */
export const MATURITIES = raw.maturities as readonly number[];
/** One row per month from `START`: the yield at each maturity, percent a year. */
export const YIELDS = raw.rows as readonly (readonly number[])[];

const [START_YEAR, START_MONTH] = raw.start.split("-").map(Number);

/** Row index -> calendar month. */
function monthOf(i: number): { year: number; month0: number } {
  const m = START_MONTH - 1 + i;
  return { year: START_YEAR + Math.floor(m / 12), month0: m % 12 };
}

/** Row index -> "November 2026". */
export function monthName(i: number): string {
  const { year, month0 } = monthOf(i);
  return `${MONTHS_LONG[month0]} ${year}`;
}

/** Row index of January of `year` (may be outside the data). */
export const indexOfYear = (year: number) => (year - START_YEAR) * 12 - (START_MONTH - 1);

/** Long minus short, in percentage points. Negative when the curve is inverted. */
export const spreadOf = (row: readonly number[]) => row[row.length - 1] - row[0];
