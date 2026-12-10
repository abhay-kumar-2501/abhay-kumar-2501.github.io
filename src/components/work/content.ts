/**
 * Copy for the Work page.
 * - Case rows (the research, shared with Home), set like a citation: title, a byline (authors or role), one summary
 *   (action first), the methods line and the link to the case study. The dates and the setting sit in the facts
 *   column from 1024px, on the tool rows' columns; below that they follow the byline.
 *   Negative figures in a summary are written with the real minus sign (U+2212); the row sets them red.
 * - Tools: the one-sentence description and the "Open site" URL come from the registry in @/lib/tools (shared with
 *   Home); `detail` adds the strongest concrete fact (together at most three lines at the measure); `stack` and
 *   `note` share the meta line under it; `type` is the kind of tool, shown at the right.
 * - Tools are listed in the order of the ranking in .claude/redesign/answers/tool-ranking.md (a local note, not in the repo) (the same order as @/lib/tools).
 */
import { formatRange } from "@/lib/format";
import { githubRepoUrl, SITE_URL } from "@/lib/site";
import type { ToolId } from "@/lib/tools";

export type CaseItem = {
  href: string;
  title: string;
  summary: string;
  /** Citation-style byline: the authors, or his role. One string used on Home and Work. */
  byline: string;
  /** Where the work was done ("Class project, Data Science for Finance"). */
  setting: string;
  /** The date range, from formatRange. */
  dates: string;
  meta: readonly string[];
};

export const CASE_ITEMS: readonly CaseItem[] = [
  {
    href: "/work/sentiment",
    title: "News Sentiment and the S&P 500",
    summary:
      "We tested whether daily sentiment from about 6.5M news stories predicts the S&P 500. On 522 unseen trading days our Elastic Net strategy returned −12.95% against +47.09% for buy and hold. The case study explains why.",
    byline: "Abhay Kumar and Mohammed Almasbah.",
    setting: "Class project, Data Science for Finance",
    dates: formatRange("Jan 2026", "May 2026"),
    meta: ["Python", "Elastic Net", "holdout testing"],
  },
  {
    href: "/work/agents",
    title: "AI Agents in a Pricing Experiment",
    summary:
      "I replicated a published adverse-selection experiment in a Python pricing simulation, with four AI agents as the sellers. I implemented the pricing and market rules, then revised the design over 20+ trials after faculty feedback.",
    byline: "Abhay Kumar, undergraduate research assistant.",
    setting: "Smeal College of Business",
    dates: formatRange("May 2026", "Aug 2026"),
    meta: ["Python", "agent simulation", "experimental economics"],
  },
];

export type ToolItem = {
  id: ToolId;
  type: string;
  /** One plain sentence with the tool's strongest concrete fact, appended to the registry sentence on Work. */
  detail: string;
  stack: readonly string[];
  /** Load note, on the meta line after the stack. */
  note?: string;
  source?: string;
  landing?: string;
};

/** The Streamlit apps sleep when idle. */
const SLOW_START = "First load can take a minute.";

export const TOOL_ITEMS: readonly ToolItem[] = [
  {
    id: "tie-out",
    type: "M&A tool",
    detail: "On demo data held back from building it, 99.6% of its vendor matches are correct, against 3.3% for a simple fuzzy match.",
    stack: ["Python", "entity matching", "Streamlit"],
    note: SLOW_START,
    source: githubRepoUrl("tieout"),
    landing: `${SITE_URL}/tieout/`,
  },
  {
    id: "lookthrough",
    type: "Research tool",
    detail:
      "The six data center builders it follows, Microsoft, Alphabet, Amazon, Meta, Oracle and CoreWeave, have committed to $1.7 trillion in borrowing and leases. The total includes leases signed but not started.",
    stack: ["Python", "SEC filings", "lease analysis"],
    source: githubRepoUrl("lookthrough"),
  },
  {
    id: "veritas",
    type: "Filing checker",
    detail: 'It checks management\'s discussion (the MD&A) against receivables, inventory, accruals and recurring "one-time" charges, marks footnote changes from the year before and writes up the findings in a PDF.',
    stack: ["Python", "SEC EDGAR", "XBRL", "Streamlit"],
    note: SLOW_START,
    source: githubRepoUrl("veritas"),
  },
  {
    id: "meridian",
    type: "Business data map",
    detail: "The data comes from Census County Business Patterns at the six-digit NAICS industry-code level. It exports a 12-slide deck and an Excel databook.",
    stack: ["TypeScript", "Census data", "static site"],
  },
  {
    id: "riverbank",
    type: "Poker odds tool",
    detail: "Its odds come from 30,000 simulated deals, within 0.6 points at a 95% margin. A learned layer, trained on simulated decisions, was checked against 10,000 decisions from recorded games.",
    stack: ["TypeScript", "Next.js", "Monte Carlo", "Bayesian ranges"],
    source: githubRepoUrl("riverbank"),
  },
  {
    id: "flight-deck",
    type: "Flight simulator",
    detail: "Everything runs in the browser, large 3D models included.",
    stack: ["3D", "simulation", "static site"],
    note: "Large 3D models can take a few seconds to load.",
  },
];
