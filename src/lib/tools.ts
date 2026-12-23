/**
 * The tool registry: one source for each tool's name, site URL and the one sentence that describes it. Work
 * reads `sentence` from here and adds its own detail line (work/content.ts). Pages link to a tool only through
 * <ToolLinks> (@/components/work/tool-links), which puts a sleeping app after its fallback and adds WAKE_NOTE.
 */
import { PAGES } from "./site";

export type ToolId = "tie-out" | "lookthrough" | "veritas" | "meridian" | "riverbank" | "flight-deck" | "blue-sky-alibi";

/**
 * Tools on Streamlit's free hosting go to sleep when nobody uses them and stay asleep until a visitor presses a
 * button, so they are never the first link. The type makes `fallback` required for them; scripts/postbuild.mjs
 * checks the built pages as well. Every other host is listed in AlwaysUpUrl: add a new one only if it answers at once.
 */
type SleepingUrl = `https://${string}.streamlit.app/`;
type AlwaysUpUrl =
  | `https://abhay-kumar.com/${string}`
  | "https://riverbank-ashen.vercel.app/"
  | "https://blue-sky-alibi.pages.dev/";

/** The one note shown beside every link to a sleeping app: what the visitor will see and what to press. */
export const WAKE_NOTE =
  'The live app goes to sleep when nobody uses it. If it is asleep, press "Yes, get this app back up!" and give it about a minute.';

type Destination =
  /** The tool's own site ("Open site"). */
  | { open: AlwaysUpUrl; fallback?: never }
  /** An app that sleeps ("Open the live app"), and the page that always loads and comes before it. */
  | { open: SleepingUrl; fallback: { href: string; label: string } };

export type Tool = Destination & {
  id: ToolId;
  name: string;
  /**
   * One complete sentence saying what the tool does. It always sits under the tool's name, so it does not open with the
   * name: every one has the same shape, "It" and a present-tense verb ("It maps ..."), so the list reads as one
   * voice. At most one number, with its status. No superlatives.
   */
  sentence: string;
  /**
   * The year it was built, shown beside the name. Not on the résumé: the year its GitHub repository was created
   * (all in 2026; MERIDIAN and Blue Sky Alibi from their private source repos).
   */
  year: number;
};

/**
 * Every tool, in display order: ranked by a weighted score for finance recruiters and industry readers (relevance,
 * measured result, technical depth, data and rigor, live polish). The scoring is in .claude/redesign/answers/tool-ranking.md (a local note, not in the repo).
 */
const TOOLS: readonly Tool[] = [
  {
    id: "tie-out",
    name: "Tie-Out",
    year: 2026,
    open: "https://tie-out.streamlit.app/",
    fallback: { href: "https://abhay-kumar.com/tieout/", label: "See how it works" },
    sentence:
      "It traces a demo merger's purchasing savings back to the source data and finds that $6M to $13M of the $32M a simple estimate shows is supported.",
  },
  {
    id: "lookthrough",
    name: "Lookthrough",
    year: 2026,
    open: "https://abhay-kumar.com/lookthrough/",
    sentence: "It shows, in dollars, how much of a retirement fund is invested in companies that build or supply AI data centers.",
  },
  {
    id: "veritas",
    name: "VERITAS",
    year: 2026,
    open: "https://veritas-sec.streamlit.app/",
    fallback: { href: PAGES.veritas.href, label: "See a worked example" },
    sentence:
      "It reads a company's SEC filings and flags where what management says doesn't match the company's own numbers.",
  },
  {
    id: "meridian",
    name: "MERIDIAN",
    year: 2026,
    open: "https://abhay-kumar.com/meridian-site/",
    sentence:
      "It maps 970 types of business county by county: how many there are, how much revenue one brings in and the towns it rates highest for buying one.",
  },
  {
    id: "blue-sky-alibi",
    name: "Blue Sky Alibi",
    year: 2026,
    open: "https://blue-sky-alibi.pages.dev/",
    sentence:
      "It compares the flight delays U.S. airlines gave weather as the reason for with the weather reports from both airports, at the 30 busiest U.S. airports.",
  },
  {
    id: "riverbank",
    name: "Riverbank",
    year: 2026,
    open: "https://riverbank-ashen.vercel.app/",
    sentence:
      "It shows your chance to win in a home game of Texas Hold'em and whether to fold, call or raise.",
  },
  {
    id: "flight-deck",
    name: "Flight Deck",
    year: 2026,
    open: "https://abhay-kumar.com/flight-deck/",
    sentence:
      "It simulates the electrical, hydraulic, fuel and engine systems of six aircraft, with checkrides (the practical tests pilots take).",
  },
];

export function toolById(id: string): Tool | undefined {
  return TOOLS.find((t) => t.id === id);
}
