/**
 * Copy for the Work index, ported word for word from the old work/index.html.
 * - Case rows: title and question from the old index rows (02.1, 02.2); one summary and one role-and-dates line per
 *   case, shared with Home.
 * - Tools: `sentence` is the old index-row one-liner (the `<small>` under each name); `detail` is the old card's
 *   "Under the hood" line (`.wi-stat`); `stack` is the card's tag list (re-cased, shown as plain text); `type` is the
 *   old Type column. URLs for "Try it here" and "Open site" come from the registry in @/lib/tools, never from here.
 * - Other experience: the old "B" cards; `anchor` links to the Record entry where one exists.
 */
import type { ToolId } from "@/lib/tools";

export type CaseItem = {
  href: string;
  title: string;
  question: string;
  summary: string;
  /** Role and dates, one string used on both Home and Work (design audit P2-8). */
  when: string;
  meta: readonly string[];
};

export const CASE_ITEMS: readonly CaseItem[] = [
  {
    href: "/work/sentiment",
    title: "Reading the News",
    question: "Does news sentiment predict the S&P 500?",
    summary:
      "6.5M stories and one Elastic Net. On 522 unseen trading days it returned −12.95% against +47.09% for buy-and-hold. The case study explains why.",
    when: "Quantitative research, Jan–May 2026",
    meta: ["Python", "Elastic Net", "holdout testing"],
  },
  {
    href: "/work/agents",
    title: "Agents at Market",
    question: "Can AI agents stand in for people in an economics experiment?",
    summary:
      "I rebuilt a human-participant pricing experiment in Python with four AI agents in the seats, then revised it across 20+ trials on faculty feedback.",
    when: "Research assistant, Smeal, May–Aug 2026",
    meta: ["Python", "agent simulation", "experimental economics"],
  },
];

export type ToolItem = {
  id: ToolId;
  type: string;
  sentence: string;
  detail: string;
  stack: readonly string[];
  source?: string;
  landing?: string;
  /** The Streamlit apps sleep when idle (plan §9 item 30 wording). */
  slowStart?: boolean;
};

export const TOOL_ITEMS: readonly ToolItem[] = [
  {
    id: "meridian",
    type: "Market lookup",
    sentence:
      "Every US industry, county by county: how many businesses, how big, what a typical one takes in. 970 industries on Census data.",
    detail:
      "Under the hood: six-digit NAICS codes from Census County Business Patterns, read through seven lenses. Every number opens its formula, inputs and source; one click builds a 12-slide deck and an Excel databook.",
    stack: ["TypeScript", "Census data", "static site"],
  },
  {
    id: "veritas",
    type: "Filing checker",
    sentence:
      "Do a company’s claims match its own numbers? Type a stock symbol and compare its filings with its figures, every claim linked to its source.",
    detail:
      "Under the hood: the MD&A against receivables, inventory, accruals, capitalization and recurring “one-time” charges, plus a year-over-year footnote redline and a proxy pay check, rolled into a capped 0–100 consistency score and a two-page PDF summary.",
    stack: ["Python", "SEC EDGAR", "XBRL", "Streamlit"],
    source: "https://github.com/abhay-kumar-2501/veritas",
    slowStart: true,
  },
  {
    id: "tie-out",
    type: "M&A tool",
    sentence: "How much of a merger’s purchasing saving actually holds up, every dollar traced to a source row.",
    detail:
      "Demo merger: a $32M quick estimate becomes $6–13M that holds up. Under the hood: vendor matching at 99.6% precision vs 3.3% for a naive baseline.",
    stack: ["Python", "entity matching", "Streamlit"],
    source: "https://github.com/abhay-kumar-2501/tieout",
    landing: "https://abhay-kumar.com/tieout/",
    slowStart: true,
  },
  {
    id: "lookthrough",
    type: "Research tool",
    sentence:
      "How much of your retirement fund is riding on AI’s data centers, in dollars, and what the six builders have promised to pay.",
    detail:
      "Borrowing plus leases, including leases signed but not started: $1.7 trillion promised. An S&P 500 fund holds 16 cents of each dollar in the six.",
    stack: ["Python", "SEC filings", "lease analysis"],
    source: "https://github.com/abhay-kumar-2501/lookthrough",
  },
  {
    id: "riverbank",
    type: "Decision tool",
    sentence:
      "A poker helper for home games: record the hand and see your chance to win, and whether to fold, call or raise, with the reason.",
    detail:
      "Under the hood: simulated odds with a 95% error margin (±0.6 pts at 30,000 deals, shown under Expert numbers); a learned layer trained on 543,000 simulated decisions, checked against 10,000 real ones.",
    stack: ["TypeScript", "Next.js", "Monte Carlo", "Bayesian ranges"],
    source: "https://github.com/abhay-kumar-2501/riverbank",
  },
  {
    id: "flight-deck",
    type: "Simulator",
    sentence:
      "Aircraft electrical, hydraulic, fuel and engine systems, simulated in your browser. Six aircraft, with checkrides.",
    detail: "Under the hood: large 3D models running entirely in the browser, so give it a few seconds to load.",
    stack: ["3D", "simulation", "static site"],
  },
];

export type AlsoItem = { title: string; sentence: string; anchor?: string };

export const ALSO_ITEMS: readonly AlsoItem[] = [
  {
    title: "Nittany Markets Analysis Association",
    sentence:
      "I presented market outlooks to 100+ members at general body meetings, covering macro and equity trends.",
    anchor: "r-nmaa",
  },
  {
    title: "Consultant Training Program",
    sentence: "Practice at structuring a case: frame the problem, test a hypothesis, say what the evidence supports.",
  },
  {
    title: "Happy Valley Communications",
    sentence: "Marketing research for a client, on a team of five.",
  },
];
