/**
 * Home page copy, ported word for word from index.html (the old home page). Only templated chrome is gone:
 * kickers, "§" numbers, middle dots (now commas), arrows, the "†" note about the cut agents chart.
 */
import type { ToolId } from "@/lib/tools";

export const HOME_CASES = [
  {
    href: "/work/sentiment",
    title: "Reading the News",
    end: "Quantitative research, Jan–May 2026",
    question: "Does news sentiment predict the S&P 500?",
    summary:
      "6.5M stories, one Elastic Net, 522 unseen days. We tested it and it lost: −12.95% against +47.09% for buy-and-hold. The case study covers what I learned.",
    meta: ["Python", "Elastic Net", "holdout testing"],
    chart: true,
  },
  {
    href: "/work/agents",
    title: "Agents at Market",
    end: "Research assistant, Smeal, May–Aug 2026",
    question: "Can AI agents stand in for people in an economics experiment?",
    summary:
      "I rebuilt a human-participant pricing experiment in Python with four AI agents in the seats, then revised it across 20+ trials on faculty feedback.",
    meta: ["Python", "agent simulation", "experimental economics"],
    chart: false,
  },
] as const;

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

/** The six figures; `source` is the old pull-down slip text (data-prov), `hrefLabel` its link (data-prov-link). */
export const HOME_FIGURES = [
  {
    value: "3.99",
    label: "GPA, of 4.00",
    source: "Résumé, Education. Cumulative across four semesters; Dean’s List in each.",
    href: "/record#edu-h",
    hrefLabel: "See the statement",
  },
  {
    value: "6,000+",
    label: "Trading days analyzed",
    source:
      "24 years of daily S&P 500 returns, matched to the news feed. The method and the split are in the case study.",
    href: "/work/sentiment",
    hrefLabel: "Read the method",
  },
  {
    value: "4 / 20+",
    label: "AI agents / design trials",
    source:
      "Research assistantship at Smeal, May–Aug 2026: four agents in the seats, 20+ design trials revised on faculty feedback.",
    href: "/work/agents",
    hrefLabel: "Read the case",
  },
  {
    value: "40+",
    label: "People on a shift I run",
    source:
      "Senior Student Manager, Penn State dining, since Oct 2024. Staff on a shift I direct; the facility has about 250.",
    href: "/record#r-dining",
    hrefLabel: "Read the entry",
  },
  {
    value: "200+",
    label: "Weekly shifts I schedule",
    source: "The same role: shifts I schedule each week from demand forecasts and labor cost analysis.",
    href: "/record#r-dining",
    hrefLabel: "Read the entry",
  },
  {
    value: "28",
    label: "Committee members, as administrative lead",
    source:
      "THON 2025: I was a member of a 28-person Dancer Relations committee and its administrative lead. The 700+ dancers and the $17.7M belong to the whole organization.",
    href: "/record#r-thon",
    hrefLabel: "Read the entry",
  },
] as const;
