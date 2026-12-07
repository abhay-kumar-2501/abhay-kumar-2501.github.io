/**
 * "Make the call": the four rounds, ported word for word from assets/js/call.js (ROUNDS, QUESTIONS, offBy,
 * closest). Every figure here is already on the site; the round-1 end figures come from src/data/sentiment.json.
 * Changes from the old file are UI only: arrows dropped from link labels, "Start over" etc. unchanged.
 */

export const MINUS = "−";

/** Signed whole-number percent, real minus: 20 -> "+20%", -12 -> "−12%", 0 -> "0%" (call.js `pct`). */
export const pct = (v: number) => (v > 0 ? "+" : v < 0 ? MINUS : "") + Math.abs(v) + "%";
const pctWords = (v: number) => (v < 0 ? "minus " : v > 0 ? "plus " : "") + Math.abs(v) + " percent";

/** Where a round's link goes: an internal page, or a tool opened in the live window. */
export type RoundLink = { href: string; label: string } | { toolId: "tie-out" | "lookthrough"; label: string };

export type Round = {
  /** Used in the end card's "… was your closest." */
  name: string;
  kind: "chart" | "slider";
  prompt: string;
  min: number;
  max: number;
  start: number;
  actual?: number;
  band?: [number, number];
  actualLabel: string;
  negative?: boolean;
  fmt: (v: number) => string;
  words: (v: number) => string;
  /** Tick labels on the number line (slider rounds) / end labels of the end-point slider (chart round). */
  scale: { v: number; label: string }[];
  help: string;
  helpTouch?: string;
  off: (d: string) => string;
  /** Source line under the figure. */
  src: string;
  link: RoundLink;
};

export const ROUNDS: readonly Round[] = [
  {
    name: "the holdout return",
    kind: "chart",
    prompt:
      "We trained a model on 6.5M news stories, then tested it on 522 trading days it had never seen. Buy-and-hold made +47.09%. Where did our strategy finish?",
    min: -50,
    max: 75,
    start: 0,
    actual: -12.95,
    actualLabel: MINUS + "12.95%",
    negative: true,
    fmt: pct,
    words: pctWords,
    scale: [
      { v: -50, label: MINUS + "50%" },
      { v: 75, label: "+75%" },
    ],
    help: "Draw where our strategy went next.",
    helpTouch: "Drag the dot.",
    off: (d) => d + " pts",
    src: "Holdout, Jan 2024–Jan 2026. The instructor’s daily results for our model; figures from the final report.",
    link: { href: "/work/sentiment", label: "Read what went wrong" },
  },
  {
    name: "the hit rate",
    kind: "slider",
    prompt: "On those 522 days, how often did the model call the next day’s direction right?",
    min: 30,
    max: 70,
    start: 60,
    actual: 49.81,
    actualLabel: "49.81%",
    fmt: (v) => v + "%",
    words: (v) => v + " percent",
    scale: [
      { v: 30, label: "30%" },
      { v: 50, label: "50%" },
      { v: 70, label: "70%" },
    ],
    help: "Slide to your guess.",
    off: (d) => d + " pts",
    src: "From Reading the News: the 522 held-out trading days",
    link: { href: "/work/sentiment#ch3", label: "See what the model kept" },
  },
  {
    name: "the merger savings",
    kind: "slider",
    prompt:
      "A merger’s procurement savings add up to $32M on a first pass. How much holds up once every dollar is traced to its source rows?",
    min: 0,
    max: 32,
    start: 24,
    band: [6, 13],
    actualLabel: "$6–13M",
    fmt: (v) => "$" + v + "M",
    words: (v) => "$" + v + " million",
    scale: [
      { v: 0, label: "$0" },
      { v: 16, label: "$16M" },
      { v: 32, label: "$32M" },
    ],
    help: "Slide to your guess.",
    off: (d) => "$" + d + "M",
    src: "From Tie-Out’s demo: a merger’s savings, traced to source rows",
    link: { toolId: "tie-out", label: "Try Tie-Out" },
  },
  {
    name: "the AI share",
    kind: "slider",
    prompt: "Of each dollar in an S&P 500 fund, how many cents sit in the six companies building AI’s data centers?",
    min: 0,
    max: 50,
    start: 5,
    actual: 16,
    actualLabel: "16¢",
    fmt: (v) => v + "¢",
    words: (v) => v + " cents",
    scale: [
      { v: 0, label: "0¢" },
      { v: 25, label: "25¢" },
      { v: 50, label: "50¢" },
    ],
    help: "Slide to your guess.",
    off: (d) => d + "¢",
    src: "From Lookthrough: one S&P 500 fund dollar, in cents",
    link: { toolId: "lookthrough", label: "Try Lookthrough" },
  },
];

/** The end card's three questions (call.js QUESTIONS). */
export const QUESTIONS = [
  "Is there a news-sentiment edge at intraday speed?",
  "Where do AI agents behave like the people they stand in for, and where don’t they?",
  "What happens to an index fund if the AI build-out doesn’t pay off?",
] as const;

export const ASK_LINE = "If you work on any of these, or think I’m asking the wrong question, tell me.";
export const MAIL_SUBJECT = "A question about your site";

/** The skipped / no-JS state: the four answers (index.html .call-static). */
export const ANSWERS: readonly { q: string; a: string; negative?: boolean; link: RoundLink }[] = [
  {
    q: "Our news-sentiment strategy over 522 unseen trading days (buy-and-hold made +47.09%)",
    a: MINUS + "12.95%",
    negative: true,
    link: { href: "/work/sentiment", label: "Read what went wrong" },
  },
  {
    q: "Days the model called the next day’s direction right (a coin flip)",
    a: "49.81%",
    link: { href: "/work/sentiment#ch3", label: "See what the model kept" },
  },
  {
    q: "Merger savings that hold up, of a $32M first pass",
    a: "$6–13M",
    link: { toolId: "tie-out", label: "Try Tie-Out" },
  },
  {
    q: "Cents of each S&P 500 fund dollar in the six companies building AI’s data centers",
    a: "16¢",
    link: { toolId: "lookthrough", label: "Try Lookthrough" },
  },
];

const fnum = (d: number) => String(+d.toFixed(2));

/** Distance from the answer (0 inside a band). */
export function missBy(Q: Round, g: number): number {
  if (Q.band) return g < Q.band[0] ? Q.band[0] - g : g > Q.band[1] ? g - Q.band[1] : 0;
  return Math.abs(g - (Q.actual ?? 0));
}

/** "off by 33 pts" / "spot on" / "inside the range" (call.js offBy), sentence-cased for a label. */
export function offBy(Q: Round, g: number): string {
  const d = missBy(Q, g);
  if (d < 0.005) return Q.band ? "Inside the range" : "Spot on";
  return "Off by " + Q.off(fnum(d));
}

/** Which of the four calls was closest, normalised by each round's range (call.js closest). */
export function closest(g: readonly (number | null)[]): string | null {
  if (g.some((x) => x == null)) return null;
  let best = -1;
  let bd = Infinity;
  ROUNDS.forEach((Q, i) => {
    const n = missBy(Q, g[i] as number) / (Q.max - Q.min);
    if (n < bd) {
      bd = n;
      best = i;
    }
  });
  return best > -1 ? ROUNDS[best].name : null;
}
