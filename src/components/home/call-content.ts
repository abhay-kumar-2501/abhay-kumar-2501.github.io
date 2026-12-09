/**
 * Copy and figures for "Make the call". The end figures are read from the last holdout row of
 * src/data/sentiment.json (passed down as props by the server component), so they can never drift from the case
 * study. Nothing here imports the data itself, so the JSON stays out of the Home bundle.
 */
import { formatPercent } from "@/lib/sentiment-format";

/** Where each line finished, as a change from $1 (fractions): buy and hold +0.4709, the strategy −0.1295. */
export type CallEnd = { readonly buyHold: number; readonly strategy: number };

/** The strategy's finish in percent, rounded to the reported two decimals (−12.95). */
export const actualOf = (end: CallEnd) => Math.round(end.strategy * 10000) / 100;

export const callPrompt = (end: CallEnd) =>
  `We trained a model on about 6.5M news stories, then tested it on 522 trading days it had never seen. Buy and hold made ${formatPercent(end.buyHold)}. Where do you think our strategy finished?`;

/** Signed whole-number percent, true minus sign: 20 -> "+20%", -12 -> "−12%", 0 -> "0%". */
export const pct = (v: number) => formatPercent(v / 100, 0);
/** Signed percent with two decimals: -12.948 -> "−12.95%". */
export const pct2 = (v: number) => formatPercent(v / 100, 2);
export const pctWords = (v: number) => (v < 0 ? "minus " : v > 0 ? "plus " : "") + Math.abs(v) + " percent";

export const CALL = {
  /** Range of the end-point slider and the chart's y axis, in percent. */
  min: -50,
  max: 75,
  start: 0,
  help: "Draw on the chart where you think our strategy went next.",
  helpTouch: "Drag the dot to draw where you think our strategy went next.",
  src: "Holdout, Jan 2024 to Jan 2026. The instructor's daily results for our model, figures from the final report.",
  link: { href: "/work/sentiment", label: "Read what went wrong" },
} as const;

/** A full sentence, without its full stop: "You were off by 8.05 points" / "You got it exactly right". */
export function offBy(g: number, end: CallEnd): string {
  const d = Math.abs(g - actualOf(end));
  if (d < 0.005) return "You got it exactly right";
  return "You were off by " + String(+d.toFixed(2)) + " points";
}
