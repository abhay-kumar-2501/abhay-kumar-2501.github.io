import data from "@/data/madrid-candles.json";

/** One candle: any series with an open, a close and a range. `path` (optional) holds the price at known moments, in order. */
export type CandleDatum = {
  open: number;
  high: number;
  low: number;
  close: number;
  path?: readonly number[];
};

/**
 * The background candles' cycle: Real Madrid's La Liga matches since 2012-13, oldest first, one candle per match
 * priced in their form, the goal difference over their last 10 league matches, rolling across seasons
 * (scripts/fetch-madrid.mjs, run before every build; the hourly scheduled deploy keeps it fresh).
 */
export const MATCH_CANDLES: readonly CandleDatum[] = data.candles;
