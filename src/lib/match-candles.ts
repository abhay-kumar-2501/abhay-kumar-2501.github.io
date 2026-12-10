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
 * priced in the season's running goal difference (scripts/fetch-madrid.mjs, run before every build; the hourly
 * scheduled deploy keeps it fresh). A null between seasons leaves one slot empty, since goal difference starts again
 * at 0 there.
 */
export const MATCH_CANDLES: readonly (CandleDatum | null)[] = data.candles.flatMap((c, i) =>
  "mark" in c && i > 0 ? [null, c] : [c],
);
