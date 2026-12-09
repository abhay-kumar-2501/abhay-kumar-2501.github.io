/**
 * Copy for the Work page.
 * - Case rows: title, one summary (action first) and one role-and-dates line per case, shared with Home.
 * - Tools: `description` is one sentence, a past-tense verb first, saying what he made and what it shows; `detail`
 *   adds the strongest concrete fact (together at most three lines at the measure); `stack` and `note` share the
 *   meta line under it; `type` is the kind of tool, shown at the right. "Open site" URLs come from the registry in
 *   @/lib/tools, never from here.
 * - Other experience: `anchor` links to the Experience entry where one exists.
 */
import { formatRange } from "@/lib/format";
import { githubRepoUrl, SITE_URL } from "@/lib/site";
import type { ToolId } from "@/lib/tools";

export type CaseItem = {
  href: string;
  title: string;
  summary: string;
  /** Role and dates, one string used on both Home and Work (design audit P2-8). */
  when: string;
  meta: readonly string[];
};

export const CASE_ITEMS: readonly CaseItem[] = [
  {
    href: "/work/sentiment",
    title: "Reading the News",
    summary:
      "We tested whether daily sentiment from about 6.5M news stories predicts the S&P 500. On 522 unseen trading days our Elastic Net strategy returned −12.95% against +47.09% for buy and hold. The case study explains why.",
    when: `Quantitative research, ${formatRange("Jan 2026", "May 2026")}`,
    meta: ["Python", "Elastic Net", "holdout testing"],
  },
  {
    href: "/work/agents",
    title: "Agents at Market",
    summary:
      "I rebuilt a human-participant pricing experiment in Python with four AI agents in the seats, then revised it across 20+ trials on faculty feedback.",
    when: `Research assistant, Smeal, ${formatRange("May 2026", "Aug 2026")}`,
    meta: ["Python", "agent simulation", "experimental economics"],
  },
];

export type ToolItem = {
  id: ToolId;
  type: string;
  description: string;
  /** One plain sentence with the tool's strongest concrete fact, appended to the description on Work. */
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
    id: "meridian",
    type: "Market lookup",
    description: "Mapped every US industry by county to show how many businesses there are, how big they are and what one takes in.",
    detail: "It uses six-digit NAICS data from Census County Business Patterns and exports a 12-slide deck and an Excel databook.",
    stack: ["TypeScript", "Census data", "static site"],
  },
  {
    id: "veritas",
    type: "Filing checker",
    description: "Built a filing checker to test whether a company's claims match its own numbers.",
    detail: 'It checks the MD&A against receivables, inventory, accruals and recurring "one-\u2060time" charges, and redlines footnotes year over year.',
    stack: ["Python", "SEC EDGAR", "XBRL", "Streamlit"],
    note: SLOW_START,
    source: githubRepoUrl("veritas"),
  },
  {
    id: "tie-out",
    type: "M&A tool",
    description: "Traced a demo merger's purchasing savings to source rows: a $32M quick estimate becomes $6M to $13M that holds up.",
    detail: "Vendors are matched at 99.6% precision, against 3.3% for a naive baseline.",
    stack: ["Python", "entity matching", "Streamlit"],
    note: SLOW_START,
    source: githubRepoUrl("tieout"),
    landing: `${SITE_URL}/tieout/`,
  },
  {
    id: "lookthrough",
    type: "Research tool",
    description: "Measured, in dollars, how much of a retirement fund rides on AI's data centers.",
    detail: "The six builders have promised $1.7 trillion in borrowing and leases; the total includes leases signed but not started.",
    stack: ["Python", "SEC filings", "lease analysis"],
    source: githubRepoUrl("lookthrough"),
  },
  {
    id: "riverbank",
    type: "Decision tool",
    description: "Built a poker helper for home games that says when to fold, call or raise.",
    detail: "Odds are within 0.6 points at 30,000 deals (95% margin); a learned layer trained on 543,000 simulated decisions was checked against 10,000 actual ones.",
    stack: ["TypeScript", "Next.js", "Monte Carlo", "Bayesian ranges"],
    source: githubRepoUrl("riverbank"),
  },
  {
    id: "flight-deck",
    type: "Simulator",
    description: "Simulated the electrical, hydraulic, fuel and engine systems of six aircraft in the browser, with checkrides.",
    detail: "Its large 3D models run entirely in the browser.",
    stack: ["3D", "simulation", "static site"],
    note: "Large 3D models can take a few seconds to load.",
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
    sentence: "It gave me practice structuring a case: framing the problem, testing a hypothesis and saying what the evidence supports.",
  },
  {
    title: "Happy Valley Communications",
    sentence: "I did marketing research for a client, on a team of five.",
  },
];
