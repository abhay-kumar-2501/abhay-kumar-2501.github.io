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
 * (scripts/fetch-madrid.mjs, run before every build; the hourly scheduled deploy rebuilds with whatever openfootball has
 * published by then). Only the fields the client draws are exported: the labels and `dropped` stay in the JSON for the
 * build-time checks (scripts/check-montecarlo.mjs).
 */
export const MATCH_CANDLES: readonly CandleDatum[] = data.candles.map(({ open, high, low, close, path }) => ({
  open,
  high,
  low,
  close,
  path,
}));
