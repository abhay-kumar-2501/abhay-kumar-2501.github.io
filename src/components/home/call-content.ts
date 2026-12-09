/**
 * Copy and figures for "Make the call". The end figures are read from the last holdout row of
 * src/data/sentiment.json, so they can never drift from the case study.
 */
import { formatPercent, holdoutRows } from "@/lib/sentiment";

const last = holdoutRows[holdoutRows.length - 1];

/** Where each line finished, as a change from $1 (fractions): buy and hold +0.4709, the strategy −0.1295. */
export const END = { buyHold: last.buyHold - 1, strategy: last.strategy - 1 } as const;

/** Signed whole-number percent, true minus sign: 20 -> "+20%", -12 -> "−12%", 0 -> "0%". */
export const pct = (v: number) => formatPercent(v / 100, 0);
/** Signed percent with two decimals: -12.948 -> "−12.95%". */
export const pct2 = (v: number) => formatPercent(v / 100, 2);
export const pctWords = (v: number) => (v < 0 ? "minus " : v > 0 ? "plus " : "") + Math.abs(v) + " percent";

export const CALL = {
  prompt: `We trained a model on 6.5M news stories, then tested it on 522 trading days it had never seen. Buy and hold made ${formatPercent(END.buyHold)}. Where do you think our strategy finished?`,
  /** Range of the end-point slider and the chart's y axis, in percent. */
  min: -50,
  max: 75,
  start: 0,
  /** The strategy's finish in percent, rounded to the reported two decimals (−12.95). */
  actual: Math.round(END.strategy * 10000) / 100,
  help: "Draw on the chart where you think our strategy went next.",
  helpTouch: "Drag the dot to draw where you think our strategy went next.",
  src: "Holdout, Jan 2024 to Jan 2026. The instructor's daily results for our model, figures from the final report.",
  link: { href: "/work/sentiment", label: "Read what went wrong" },
} as const;

/** A full sentence, without its full stop: "You were off by 8.05 points" / "You got it exactly right". */
export function offBy(g: number): string {
  const d = Math.abs(g - CALL.actual);
  if (d < 0.005) return "You got it exactly right";
  return "You were off by " + String(+d.toFixed(2)) + " points";
}
