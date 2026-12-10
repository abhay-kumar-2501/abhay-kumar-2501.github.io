/**
 * The background candles behind Home's Contact section: real years of the U.S. stock market in an order that looks
 * random but follows from one sentence.
 *
 * 1. digest = SHA-256 of KEY (UTF-8), through Web Crypto (the browser's and Node's).
 * 2. state = the digest's first 16 bytes as four big-endian signed 32-bit integers.
 * 3. g = pure-rand xoroshiro128+ from that state.
 * 4. Candle n: y = uniformInt(g, 0, 154) picks the calendar year 1871 + y; its path is the index's 13 monthly values
 *    from that January to the next, divided by the January value (path[0] = 1): open 1, close path[12], high and low
 *    the path's max and min. Up when close >= open.
 * 5. The chart's level is a running log: logLevel[n + 1] = logLevel[n] + ln(close).
 *
 * No path aliases and no React: scripts/check-montecarlo.mjs imports this file directly (Node type stripping) and
 * pins the digest, the state and the first candles. Callers pass the index in.
 */
import { xoroshiro128plusFromState } from "pure-rand/generator/xoroshiro128plus";
import { uniformInt } from "pure-rand/distribution/uniformInt";

export const KEY = "Abhay Kumar, Penn State, finance and economics, May 2028";
const FIRST_YEAR = 1871;

export type KeyedCandle = {
  /** The calendar year (1871 to 2025). */
  year: number;
  /** The 13 monthly values of that year, January = 1. */
  path: Float64Array;
  high: number;
  low: number;
  close: number;
  up: boolean;
};

/** SHA-256 of the key as hex, and the generator's starting state. */
export async function keyState(key: string = KEY): Promise<{ hex: string; state: [number, number, number, number] }> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  const view = new DataView(digest.buffer);
  const hex = Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
  return { hex, state: [view.getInt32(0), view.getInt32(4), view.getInt32(8), view.getInt32(12)] };
}

/** One candle for calendar-year index y (0 = 1871). */
function candleOfYear(index: readonly number[], y: number): KeyedCandle {
  const base = index[12 * y];
  const path = Float64Array.from({ length: 13 }, (_, m) => index[12 * y + m] / base);
  let high = -Infinity;
  let low = Infinity;
  for (const v of path) {
    if (v > high) high = v;
    if (v < low) low = v;
  }
  return { year: FIRST_YEAR + y, path, high, low, close: path[12], up: path[12] >= 1 };
}

/** The candle stream for a state: `next()` returns candle 0, 1, 2, ... */
export function candleSource(index: readonly number[], state: readonly number[]) {
  const g = xoroshiro128plusFromState(state);
  const last = Math.floor((index.length - 1) / 12) - 1;
  return { next: () => candleOfYear(index, uniformInt(g, 0, last)) };
}
