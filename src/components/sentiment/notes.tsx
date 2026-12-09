import type { ReactNode } from "react";

/**
 * The case study's eight notes, in the order they are first referenced with the explorer closed (the
 * explorer's what-if note comes last). Shared by the page, the coin test and the explorer. Once the explorer is
 * open the what-if note is numbered 5 and the later ones shift (noteNumber in ./figure-order.tsx).
 * The figures after Fig. 1 renumber when the explorer opens, so the notes name them instead of numbering them.
 */
export const SENTIMENT_NOTES: readonly ReactNode[] = [
  <>
    The feed and returns in step 1 are what we built the model on. The news and returns for the holdout, January
    2024 to January 2026, were held back until the model had been scored (note 3). The raw data isn&apos;t posted here.
  </>,
  <>
    The 4 PM cutoff is adjusted for time zones and daylight saving. It is the main guard against lookahead, which is
    using information that wasn&apos;t available yet. The others: rolling features shifted by a day, rows never
    shuffled and the scaler fit on training data only. These guard the obvious leaks; they don&apos;t prove there are none.
  </>,
  <>
    We never saw the holdout data: our instructor ran our prediction file on it one trading day at a time and sent
    back the results.
  </>,
  <>
    The 2024 to 2026 holdout curves on this page are the instructor&apos;s daily results for our model, compounded from
    $1, so they end exactly on the report&apos;s −12.95% and +47.09%, with the −41.08% drawdown bottoming on April 9,
    2025. Only the 2019 to 2023 validation curves are traced from the charts in our deck, so they are close, not exact.
    They end at about +43% and +68%, but our notebook&apos;s final values are $1.33 for the strategy and $1.68 for buy
    and hold, so read the strategy&apos;s validation curve as a rough shape, not a result. The trace also misses the
    strategy&apos;s brief fall in the March 2020 crash. The validation rates, 8.31% and 13.17% a year, are the average
    daily return times 252, not compounded; compounded, $1.33 and $1.68 over those 1,208 trading days come to about
    6.2% and 11.4% a year. Wherever a figure has two decimals, it is the report&apos;s.
  </>,
  <>
    The model saw standardized features, so the coefficients compare like with like. The magnitudes under What the model kept are read
    off our coefficient chart and shown relative to the largest; the signs are exact.
  </>,
  <>
    On the holdout: information coefficient −0.02 (t = −0.47), directional accuracy 49.81%, out-of-sample R² of about
    −0.01. The information coefficient measures how well the daily signal lined up with the next day&apos;s return; this
    one isn&apos;t distinguishable from zero.
  </>,
  <>
    The coins in the coin test are simulated in your browser. The read-out uses 2,000 seeded coins of 522 flips each, so its
    numbers are the same for everyone; the coins you flip are new on every visit. The 522-day range is p plus or minus
    1.96 times the square root of (p times (1 minus p) divided by 522). It treats days as independent, which daily returns only roughly are.
  </>,
  <>
    The study&apos;s results are before trading costs. The what-if in the explorer works only on the stored curves: the blend
    rebalances at each stored point (roughly every four trading days in the traced validation, every trading day in
    the holdout), and the cost is charged on the strategy&apos;s share as the cost times the assumed share of days the
    position changes, per trading day. Both are your assumptions, not measurements from the study. For scale: in the
    holdout the actual position flipped on about 41% of days.
  </>,
];

export const note = (n: number) => SENTIMENT_NOTES[n - 1];
