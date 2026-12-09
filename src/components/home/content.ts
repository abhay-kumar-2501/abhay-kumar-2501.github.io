/**
 * Home page copy, ported from index.html (the old home page). The case rows come from @/components/work/content,
 * so Home and Work show the same strings.
 */
import type { ToolId } from "@/lib/tools";

/** The home page's own one-line descriptions (index.html .ship-d); load notes in the plan §9.30 wording. */
export const HOME_TOOLS: readonly { id: ToolId; sentence: string; note?: string }[] = [
  {
    id: "meridian",
    sentence:
      "Pick a type of business (970 to choose from) and see where they are, what one takes in, and the best towns to buy one.",
  },
  {
    id: "veritas",
    sentence:
      "Type a stock symbol or tap an example to see where a company’s words and its own numbers don’t line up, plus fine-print changes and executive pay.",
    note: "First load can take a minute.",
  },
  {
    id: "tie-out",
    sentence:
      "When two companies merge, how much do they really save by buying together? Demo: a $32M quick estimate, $6–13M that holds up.",
    note: "First load can take a minute.",
  },
  {
    id: "lookthrough",
    sentence: "How many dollars of your 401(k) ride on the AI data-center boom? Pick your fund, get the number.",
  },
  {
    id: "riverbank",
    sentence: "A poker helper for home games: enter your cards, see your chance to win and whether to fold, call or raise.",
  },
  {
    id: "flight-deck",
    sentence:
      "A browser simulator of aircraft electrical, hydraulic, fuel and engine systems: six aircraft, with checkrides.",
    note: "Large 3D models can take a few seconds to load.",
  },
];

export const HOME_QUESTIONS = [
  {
    text: "Is there a news-sentiment edge at intraday speed, in the minutes before a story is priced? Our daily test couldn’t look that closely.",
    href: "/work/sentiment",
  },
  {
    text: "Where do AI agents behave like the people they stand in for, and where don’t they?",
    href: "/work/agents",
  },
  {
    text: "An S&P 500 fund holds 16 cents of each dollar in the six companies building AI’s data centers, and those companies have promised $1.7 trillion in borrowing and leases. What happens to that fund if the build-out doesn’t pay off?",
    href: "/work#tools",
  },
] as const;
