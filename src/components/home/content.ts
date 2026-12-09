/**
 * Home page copy. The case rows come from @/components/work/content, so Home and Work show the same strings; tool
 * names and URLs come from the registry in @/lib/tools.
 */
import type { ToolId } from "@/lib/tools";

/**
 * The home page's own one-sentence descriptions, one per tool: a past-tense verb first, what it is for, and at
 * most one number. Detail lines and load notes stay on Work.
 */
export const HOME_TOOLS: readonly { id: ToolId; sentence: string }[] = [
  {
    id: "meridian",
    sentence:
      "Mapped 970 types of business by county to show where they are, what one takes in and the best towns to buy one.",
  },
  {
    id: "veritas",
    sentence:
      "Built a filing checker to show where a company's words and its own numbers don't line up, scored from 0 to 100.",
  },
  {
    id: "tie-out",
    sentence:
      "Traced a demo merger's purchasing savings to source rows: a $32M quick estimate becomes $6M to $13M that holds up.",
  },
  {
    id: "lookthrough",
    sentence: "Measured, fund by fund, how many dollars of a 401(k) ride on the AI data-center boom.",
  },
  {
    id: "riverbank",
    sentence: "Built a poker helper for home games that shows your chance to win and whether to fold, call or raise.",
  },
  {
    id: "flight-deck",
    sentence:
      "Simulated the electrical, hydraulic, fuel and engine systems of six aircraft in the browser, with checkrides.",
  },
];
