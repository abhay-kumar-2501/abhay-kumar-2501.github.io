/**
 * Copy and figures for the strategy guess. The end figures are read from the last holdout row of
 * src/data/sentiment.json (passed down as props by the server component), so they can never drift from the case
 * study. Nothing here imports the data itself, so the JSON stays out of the Work bundle.
 */
import { formatPercent } from "@/lib/sentiment-format";

/** Where each line finished, as a change from $1 (fractions): buy and hold +0.4709, the strategy −0.1295. */
export type HoldoutEnd = { readonly buyHold: number; readonly strategy: number };

/** The strategy's finish in percent, rounded to the reported two decimals (−12.95). */
const actualOf = (end: HoldoutEnd) => Math.round(end.strategy * 10000) / 100;

export const guessPrompt = (end: HoldoutEnd) =>
  `Buy and hold made ${formatPercent(end.buyHold)}. Where do you think our strategy finished?`;

/** Signed whole-number percent, true minus sign: 20 -> "+20%", -12 -> "−12%", 0 -> "0%". */
export const pct = (v: number) => formatPercent(v / 100, 0);
/** Signed percent with two decimals: -12.948 -> "−12.95%". */
export const pct2 = (v: number) => formatPercent(v / 100, 2);
export const pctWords = (v: number) => (v < 0 ? "minus " : v > 0 ? "plus " : "") + Math.abs(v) + " percent";

export const GUESS = {
  /** Range of the end-point slider and the chart's y axis, in percent. */
  min: -50,
  max: 75,
  start: 0,
  help: "Draw on the chart where you think our strategy went next.",
  helpTouch: "Drag the dot to draw where you think our strategy went next.",
  src: "Holdout (days the model never saw), Jan 2024 to Jan 2026. Daily results for our model as computed by our instructor; end figures from our final report.",
  link: { href: "/work/sentiment", label: "Read the case study" },
} as const;

/** sessionStorage key of the visitor's progress, and the window event fired whenever it is saved. */
export const GUESS_STORAGE_KEY = "ak-strategy-guess";
export const GUESS_EVENT = "ak:strategy-guess";

/** True once the visitor has checked a line or skipped to the answer in this tab (now or on an earlier run). */
export function answerShown(): boolean {
  try {
    const s = JSON.parse(sessionStorage.getItem(GUESS_STORAGE_KEY) || "null");
    return Boolean(s && (s.revealed === true || typeof s.prev === "number"));
  } catch {
    return false;
  }
}

/**
 * Work's summary of the sentiment case until the call has been made or skipped: the case-study row sits in the
 * section just above the strategy guess and its usual summary prints the answer. Same facts, without the two holdout
 * figures. The server HTML always carries it, so it must stay true with JavaScript off, where the next section prints the
 * result and there is nothing to guess with.
 */
export const CASE_SUMMARY_BEFORE_ANSWER =
  "We tested whether daily sentiment from about 6.5M news stories predicts the S&P 500, then ran our Elastic Net strategy on 522 unseen trading days. The result is in the next section, and the case study explains it.";

/**
 * One plain sentence on the visitor's call, with its full stop: whether they expected a loss, and how far off they
 * were. "You expected a loss and were off by 7.95 points." / "You expected a gain, but it lost money. You were
 * off by 32.95 points." / "You got it exactly right."
 */
export function guessFeedback(g: number, end: HoldoutEnd): string {
  const actual = actualOf(end);
  const d = Math.abs(g - actual);
  if (d < 0.005) return "You got it exactly right.";
  const off = "off by " + String(+d.toFixed(2)) + " points";
  const lost = actual < 0;
  if (g < 0 === lost) return `You expected a ${lost ? "loss" : "gain"} and were ${off}.`;
  if (g === 0) return `You expected it to break even and were ${off}.`;
  return `You expected a ${g > 0 ? "gain" : "loss"}, but it ${lost ? "lost" : "made"} money. You were ${off}.`;
}
