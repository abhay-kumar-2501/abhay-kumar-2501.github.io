/**
 * Copy for the Work page.
 * - Case rows (the research, shared with Home), set like a citation: title, a byline (authors or role, setting,
 *   dates), one summary (action first), the methods line and the link to the case study.
 * - Tools: the one-sentence description and the "Open site" URL come from the registry in @/lib/tools (shared with
 *   Home); `detail` adds the strongest concrete fact (together at most three lines at the measure); `stack` and
 *   `note` share the meta line under it; `type` is the kind of tool, shown at the right.
 * - Tools are listed in the order of the ranking in .claude/redesign/answers/tool-ranking.md (the same order as @/lib/tools).
 * - Other experience: each row links to its Experience entry and reuses that entry's summary.
 */
import { formatRange } from "@/lib/format";
import { githubRepoUrl, SITE_URL } from "@/lib/site";
import type { ToolId } from "@/lib/tools";
import { entrySummary } from "@/components/record/data";

export type CaseItem = {
  href: string;
  title: string;
  summary: string;
  /** Citation-style byline: authors (or his role), the setting and the dates. One string used on Home and Work. */
  byline: string;
  meta: readonly string[];
};

export const CASE_ITEMS: readonly CaseItem[] = [
  {
    href: "/work/sentiment",
    title: "Reading the News",
    summary:
      "We tested whether daily sentiment from about 6.5M news stories predicts the S&P 500. On 522 unseen trading days our Elastic Net strategy returned −12.95% against +47.09% for buy and hold. The case study explains why.",
    byline: `Abhay Kumar and Mohammed Almasbah. Class project, Data Science for Finance, ${formatRange("Jan 2026", "May 2026")}.`,
    meta: ["Python", "Elastic Net", "holdout testing"],
  },
  {
    href: "/work/agents",
    title: "Agents at Market",
    summary:
      "I replicated a published adverse-selection experiment in a Python pricing simulation, with four AI agents as the sellers, then revised the design over 20+ trials after faculty feedback.",
    byline: `Abhay Kumar, undergraduate research assistant. Smeal College of Business, ${formatRange("May 2026", "Aug 2026")}.`,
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
    detail: "Vendors are matched at 99.6% precision, against 3.3% for a naive baseline.",
    stack: ["Python", "entity matching", "Streamlit"],
    note: SLOW_START,
    source: githubRepoUrl("tieout"),
    landing: `${SITE_URL}/tieout/`,
  },
  {
    id: "lookthrough",
    type: "Research tool",
    detail:
      "Microsoft, Alphabet, Amazon, Meta, Oracle and CoreWeave, the six companies building them, have promised $1.7 trillion in borrowing and leases. The total includes leases signed but not started.",
    stack: ["Python", "SEC filings", "lease analysis"],
    source: githubRepoUrl("lookthrough"),
  },
  {
    id: "veritas",
    type: "Filing checker",
    detail: 'It checks the MD&A against receivables, inventory, accruals and recurring "one-time" charges, redlines footnotes year over year and gives a PDF summary.',
    stack: ["Python", "SEC EDGAR", "XBRL", "Streamlit"],
    note: SLOW_START,
    source: githubRepoUrl("veritas"),
  },
  {
    id: "meridian",
    type: "Market lookup",
    detail: "The data comes from Census County Business Patterns at the six-digit NAICS level. It exports a 12-slide deck and an Excel databook.",
    stack: ["TypeScript", "Census data", "static site"],
  },
  {
    id: "riverbank",
    type: "Decision tool",
    detail: "With 30,000 deals, its odds are within 0.6 points at a 95% margin. A learned layer, trained on 543,000 simulated decisions, was checked against 10,000 actual ones.",
    stack: ["TypeScript", "Next.js", "Monte Carlo", "Bayesian ranges"],
    source: githubRepoUrl("riverbank"),
  },
  {
    id: "flight-deck",
    type: "Simulator",
    detail: "Everything runs in the browser, large 3D models included.",
    stack: ["3D", "simulation", "static site"],
    note: "Large 3D models can take a few seconds to load.",
  },
];

/** Rows that repeat an Experience entry: the sentence is that entry's summary, so the two pages say the same thing. */
export type AlsoItem = { title: string; sentence: string; anchor: string };

const also = (title: string, anchor: string): AlsoItem => ({ title, anchor, sentence: entrySummary(anchor) });

export const ALSO_ITEMS: readonly AlsoItem[] = [
  also("Happy Valley Communications", "r-hvc"),
  also("Consultant Training Program", "r-ctp"),
  also("Nittany Markets Analysis Association", "r-nmaa"),
];
