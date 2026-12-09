/**
 * The entries on the Experience page: dates, a short first-person summary and organisation websites. `from`/`to` are "YYYY-MM" and place
 * the bars on the timeline; `dates` is the visible date (see `dates()`), written as "Jan to May 2026" (design-v2 section 7a).
 */
import { formatSigned } from "@/components/content/figures";
import { formatRange } from "@/lib/format";
import type { ToolId } from "@/lib/tools";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2025-09" -> "Sep 2025"; "present" stays. */
const ym = (v: string) => {
  if (v === "present") return v;
  const [y, m] = v.split("-");
  return `${MONTH_NAMES[Number(m) - 1]} ${y}`;
};
/** The visible dates of an entry, from its own from/to so the two cannot drift. */
const dates = (from: string, to: string) => formatRange(ym(from), ym(to));

/** The organisation's own website (opens in a new tab). */
export type Site = { url: string; name: string };

export type ToolLine = { tool: ToolId; name: string; text: string };

export type Entry = {
  /** Element id: other pages link to /record#<id>. Keep. */
  id: string;
  /** Lane label on the timeline. */
  short: string;
  from: string;
  /** "present" for open-ended. */
  to: string;
  /** A single event: drawn as a mark, not a bar. */
  point?: boolean;
  /** Dated by year only: the months on the timeline are not on the record. */
  approx?: boolean;
  dates: string;
  category: string;
  org: string;
  role: string;
  /** One or two plain first-person sentences ("At X, I ..."), every fact from the résumé kept. */
  summary?: string;
  /** Muted context line after the summary. */
  note?: string;
  tools?: readonly ToolLine[];
  link?: { href: string; label: string };
  site?: Site;
};

export const ENTRIES: readonly Entry[] = [
  {
    id: "r-dining",
    short: "Student manager, dining",
    from: "2024-10",
    to: "present",
    dates: dates("2024-10", "present"),
    category: "Work, leadership",
    org: "Penn State Auxiliary & Business Services",
    role: "Senior Student Manager",
    summary:
      "In a campus dining facility with about 250 staff, I direct 40+ employees per shift and control labor spend across 200+ weekly shifts using demand forecasts and labor cost analysis. I trained 25+ new hires by standardizing onboarding: service, food safety and POS.",
    site: {
      url: "https://liveon.psu.edu/university-park/dining",
      name: "Penn State Auxiliary & Business Services",
    },
  },
  {
    id: "r-thon",
    short: "THON 2025",
    from: "2025-02",
    to: "2025-02",
    point: true,
    dates: dates("2025-02", "2025-02"),
    category: "Leadership, service",
    org: "Penn State THON",
    role: "Dancer Relations Committee Member, Administrative Lead",
    summary:
      "I was a member of the 28-person Dancer Relations committee, one of THON's many committees, and its administrative lead. I supported engagement for 700+ dancers.",
    note: "THON 2025 raised $17.7M across the whole organization. My part was one Dancer Relations committee and its administrative side.",
    site: { url: "https://thon.org/", name: "Penn State THON" },
  },
  {
    id: "r-nmaa",
    short: "Nittany Markets",
    from: "2025-09",
    to: "2026-05",
    dates: dates("2025-09", "2026-05"),
    category: "Research",
    org: "Nittany Markets Analysis Association",
    role: "Active Member",
    summary: "I presented market outlooks to 100+ members at general body meetings, covering macro and equity trends.",
  },
  {
    id: "r-vita",
    short: "VITA tax prep",
    from: "2025-09",
    to: "2026-05",
    dates: dates("2025-09", "2026-05"),
    category: "Service",
    org: "Penn State VITA",
    role: "Volunteer",
    summary: "I prepared federal and state returns for students and low-income residents, and assisted international filers.",
  },
  {
    id: "r-sentiment",
    short: "Sentiment study",
    from: "2026-01",
    to: "2026-05",
    dates: dates("2026-01", "2026-05"),
    category: "Research",
    org: "Class project, Data Science for Finance",
    role: "News Sentiment Analysis of S&P 500 Returns",
    summary: `With a teammate, I tested in Python whether daily sentiment from about 6.5M news stories predicts next-day S&P 500 returns, using a 15-feature Elastic Net (LASSO and Ridge penalties combined) tuned with time-series cross-validation. On 522 unseen trading days the strategy returned ${formatSigned("-12.95%")} against +47.09% for buy and hold. What looked like skill early on was noise; the holdout is the result.`,
    link: { href: "/work/sentiment", label: "Read the case study" },
  },
  {
    id: "r-agents",
    short: "Research assistant",
    from: "2026-05",
    to: "2026-08",
    dates: dates("2026-05", "2026-08"),
    category: "Research",
    org: "Smeal College of Business",
    role: "Undergraduate Research Assistant",
    summary:
      "At Smeal, I built a Python pricing simulation in which AI agents replicate a human-participant economics experiment. I implemented pricing and market rules to evaluate agent decisions under information asymmetry, took results to faculty and revised the design across 20+ trials.",
    link: { href: "/work/agents", label: "Read the case study" },
    site: { url: "https://smeal.psu.edu/", name: "Smeal College of Business" },
  },
  {
    id: "r-shipped",
    short: "Six tools",
    from: "2026-01",
    to: "2026-12",
    approx: true,
    dates: "2026",
    category: "Research",
    org: "Independent projects",
    role: "Six tools I built",
    tools: [
      { tool: "meridian", name: "MERIDIAN", text: "covers any of 970 US industries, county by county. It builds a 12-slide deck and an Excel databook." },
      { tool: "veritas", name: "VERITAS", text: "checks what a company's managers said in its SEC filings against its own numbers. It gives a consistency score from 0 to 100 and a PDF summary." },
      { tool: "tie-out", name: "Tie-Out", text: "checks how much of a merger's purchasing savings holds up. On the demo merger, a $32M quick estimate becomes $6M to $13M." },
      { tool: "lookthrough", name: "Lookthrough", text: "shows how much of a retirement fund rides on AI data centers. Six builders have promised $1.7 trillion." },
      { tool: "riverbank", name: "Riverbank", text: "is a Texas Hold'em helper that says fold, call or raise. Its win odds are within 0.6 points (30,000 deals), and a learned layer is trained on 543,000 simulated decisions." },
      { tool: "flight-deck", name: "Flight Deck", text: "is a browser simulator of aircraft electrical, hydraulic, fuel and engine systems. It simulates six aircraft, with checkrides." },
    ],
    link: { href: "/work#tools", label: "See the six tools" },
  },
  {
    id: "r-leap",
    short: "LEAP mentor",
    from: "2026-06",
    to: "2026-08",
    dates: dates("2026-06", "2026-08"),
    category: "Leadership, service",
    org: "Learning Edge Academic Program",
    role: "LEAP Mentor",
    summary: "I mentored about 70 of 2,500 first-year students and ran weekly study groups alongside instructors and staff.",
    site: { url: "https://success.psu.edu/leap", name: "Learning Edge Academic Program" },
  },
];

export const HONORS = [
  "Dean's List, 4 of 4 semesters",
  "The President Walker Award",
  "Campus Dining Leadership Award",
] as const;

/**
 * Skills as one line, in the résumé's order and wording (the PDF). PowerPoint has no stated scope there,
 * so it has no parentheses here.
 */
export const SKILLS = "Excel (modeling, pivots), Python (pandas, scikit-learn), SQL (basic), PowerPoint, Bloomberg (familiar).";
