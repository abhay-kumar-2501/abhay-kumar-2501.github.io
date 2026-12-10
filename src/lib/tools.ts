/**
 * The tool registry: one source for each tool's name, site URL and the one sentence that describes it. Home and
 * Work both read `sentence` from here; Work adds its own detail line (work/content.ts). Pages link to `open` with a
 * plain external link ("Open site").
 */

export type ToolId = "tie-out" | "lookthrough" | "veritas" | "meridian" | "riverbank" | "flight-deck";

export type Tool = {
  id: ToolId;
  name: string;
  /** The tool's own site ("Open site"). */
  open: string;
  /**
   * One complete sentence saying what the tool does. It always sits under the tool's name, so it does not open with the
   * name ("It maps ..."). At most one number, with its status.
   */
  sentence: string;
  /**
   * The year it was built, shown beside the name. Not on the résumé: the year its GitHub repository was created
   * (all six between Nov 18 and Dec 1, 2026; MERIDIAN from its private source repo).
   */
  year: number;
};

/**
 * Every tool, in display order: ranked by a weighted score for finance recruiters and industry readers (relevance,
 * measured result, technical depth, data and rigor, live polish). The scoring is in .claude/redesign/answers/tool-ranking.md.
 */
export const TOOLS: readonly Tool[] = [
  {
    id: "tie-out",
    name: "Tie-Out",
    year: 2026,
    open: "https://tie-out.streamlit.app/",
    sentence:
      "On a demo merger, Tie-Out traces the purchasing savings to source rows and finds that $6M to $13M of a $32M quick estimate holds up.",
  },
  {
    id: "lookthrough",
    name: "Lookthrough",
    year: 2026,
    open: "https://abhay-kumar.com/lookthrough/",
    sentence: "Pick a retirement fund and Lookthrough shows, in dollars, how much of it rides on AI data centers.",
  },
  {
    id: "veritas",
    name: "VERITAS",
    year: 2026,
    open: "https://veritas-sec.streamlit.app/",
    sentence:
      "It reads a company's SEC filings and gives a score from 0 to 100 for how well what management says matches the company's own numbers.",
  },
  {
    id: "meridian",
    name: "MERIDIAN",
    year: 2026,
    open: "https://abhay-kumar.com/meridian-site/",
    sentence:
      "It maps 970 types of business county by county, showing how many there are, what one takes in and the best towns to buy one.",
  },
  {
    id: "riverbank",
    name: "Riverbank",
    year: 2026,
    open: "https://riverbank-ashen.vercel.app/",
    sentence:
      "Built for home games of Texas Hold'em, it shows your chance to win and whether to fold, call or raise.",
  },
  {
    id: "flight-deck",
    name: "Flight Deck",
    year: 2026,
    open: "https://abhay-kumar.com/flight-deck/",
    sentence:
      "It simulates the electrical, hydraulic, fuel and engine systems of six aircraft, with checkrides.",
  },
];

export function toolById(id: string): Tool | undefined {
  return TOOLS.find((t) => t.id === id);
}
