/**
 * "Make the call": the one question, ported from assets/js/call.js (round 1). Every figure here is already on the
 * site; the end figures come from src/data/sentiment.json.
 */

export const MINUS = "−";

/** Signed whole-number percent, real minus: 20 -> "+20%", -12 -> "−12%", 0 -> "0%" (call.js `pct`). */
export const pct = (v: number) => (v > 0 ? "+" : v < 0 ? MINUS : "") + Math.abs(v) + "%";
export const pctWords = (v: number) => (v < 0 ? "minus " : v > 0 ? "plus " : "") + Math.abs(v) + " percent";

export const CALL = {
  prompt:
    "We trained a model on 6.5M news stories, then tested it on 522 trading days it had never seen. Buy-and-hold made +47.09%. Where did our strategy finish?",
  /** Range of the end-point slider and the chart's y axis, in percent. */
  min: -50,
  max: 75,
  start: 0,
  actual: -12.95,
  help: "Draw on the chart where you think our strategy went next.",
  helpTouch: "Drag the dot to draw where you think our strategy went next.",
  noLine: "Draw a line on the chart first, or set the end point with the slider.",
  src: "Holdout, Jan 2024–Jan 2026. The instructor’s daily results for our model; figures from the final report.",
  link: { href: "/work/sentiment", label: "Read what went wrong" },
} as const;

/** "Off by 33 pts" / "Spot on" (call.js offBy). */
export function offBy(g: number): string {
  const d = Math.abs(g - CALL.actual);
  if (d < 0.005) return "Spot on";
  return "Off by " + String(+d.toFixed(2)) + " pts";
}
