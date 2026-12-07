/**
 * The record, ported word for word from record.html (entries, dates, bullets) and assets/js/record.js
 * (organisation websites). Dates: `from`/`to` are the old entries' data-from/data-to ("YYYY-MM"); `dates` is the
 * old visible date, re-set in the site's format (AGENTS.md "Labels").
 */
import type { ToolId } from "@/lib/tools";

export type Site =
  | { kind: "live"; id: "thon" | "smeal"; name: string }
  | { kind: "external"; url: string; name: string };

export type ToolLine = { tool: ToolId; name: string; text: string };

export type Entry = {
  /** Old element id: other pages link to /record#<id>. Keep. */
  id: string;
  /** Lane label on the timeline (old data-short). */
  short: string;
  from: string;
  /** "present" for open-ended. */
  to: string;
  /** A single event (old data-point): drawn as a mark, not a bar. */
  point?: boolean;
  /** Dated by year only (old data-approx): the months on the timeline are not on the record. */
  approx?: boolean;
  dates: string;
  category: string;
  org: string;
  role: string;
  bullets: readonly string[];
  /** Muted context line after the bullets (old li.note). */
  note?: string;
  tools?: readonly ToolLine[];
  /** A figure from the old entry's big number that the bullets do not already state. */
  meta?: string;
  link?: { href: string; label: string };
  site?: Site;
};

export const ENTRIES: readonly Entry[] = [
  {
    id: "r-dining",
    short: "Dining manager",
    from: "2024-10",
    to: "present",
    dates: "Oct 2024 – present",
    category: "Work, leadership",
    org: "Penn State Auxiliary & Business Services",
    role: "Senior Student Manager",
    bullets: [
      "Control labor spend across 200+ weekly shifts using demand forecasts and labor cost analysis.",
      "Direct 40+ employees per shift in a ~250-staff campus dining facility.",
      "Trained 25+ new hires by standardizing onboarding: service, food safety and POS.",
    ],
    site: {
      kind: "external",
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
    dates: "Feb 2025",
    category: "Leadership, service",
    org: "Penn State THON",
    role: "Dancer Relations Committee Member, Administrative Lead",
    bullets: [
      "Member of a 28-person Dancer Relations committee, one of THON’s many committees.",
      "Administrative lead for that committee.",
      "Supported engagement for 700+ dancers.",
    ],
    note: "Context: the $17.7M is THON 2025’s total, raised by the whole organization. My part was one Dancer Relations committee, and its administrative side.",
    site: { kind: "live", id: "thon", name: "Penn State THON" },
  },
  {
    id: "r-nmaa",
    short: "Nittany Markets",
    from: "2025-09",
    to: "2026-05",
    dates: "Sep 2025 – May 2026",
    category: "Research",
    org: "Nittany Markets Analysis Association",
    role: "Active Member",
    bullets: ["Presented market outlooks to 100+ members at general body meetings.", "Macro and equity trend analysis."],
  },
  {
    id: "r-vita",
    short: "VITA tax prep",
    from: "2025-09",
    to: "2026-05",
    dates: "Sep 2025 – May 2026",
    category: "Service",
    org: "Penn State VITA",
    role: "Volunteer",
    bullets: ["Prepared federal and state returns for students and low-income residents.", "Assisted international filers."],
  },
  {
    id: "r-sentiment",
    short: "Sentiment study",
    from: "2026-01",
    to: "2026-05",
    dates: "Jan–May 2026",
    category: "Research",
    org: "Class project, Data Science for Finance",
    role: "News Sentiment Analysis of S&P 500 Returns",
    bullets: [
      "With a teammate, tested whether daily sentiment from ~6.5M news stories predicts next-day S&P 500 returns, in Python.",
      "Built a 15-feature Elastic Net (LASSO and Ridge penalties combined), tuned with time-series cross-validation.",
      "On 522 unseen trading days the strategy returned −12.95% against +47.09% for buy-and-hold. What looked like skill early on was noise. I trust the holdout now.",
    ],
    link: { href: "/work/sentiment", label: "Read the case study" },
  },
  {
    id: "r-agents",
    short: "Research assistant",
    from: "2026-05",
    to: "2026-08",
    dates: "May–Aug 2026",
    category: "Research",
    org: "Smeal College of Business",
    role: "Undergraduate Research Assistant",
    bullets: [
      "Built a Python pricing simulation in which AI agents replicate a human-participant economics experiment.",
      "Implemented pricing and market rules to evaluate agent decisions under information asymmetry.",
      "Took results to faculty and revised the design across 20+ trials.",
    ],
    meta: "4 AI agents",
    link: { href: "/work/agents", label: "Read the case study" },
    site: { kind: "live", id: "smeal", name: "Smeal College of Business" },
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
    role: "Six tools, built to find things out",
    bullets: [],
    tools: [
      { tool: "meridian", name: "MERIDIAN", text: "any of 970 US industries, county by county; builds a 12-slide deck and an Excel databook." },
      { tool: "veritas", name: "VERITAS", text: "checks what a company’s managers said in its SEC filings against its own numbers; a 0–100 consistency score and a PDF summary." },
      { tool: "tie-out", name: "Tie-Out", text: "checks how much of a merger’s purchasing savings holds up; on the demo merger, a $32M quick estimate becomes $6–13M." },
      { tool: "lookthrough", name: "Lookthrough", text: "shows how much of a retirement fund rides on AI data centers; $1.7T promised by six builders." },
      { tool: "riverbank", name: "Riverbank", text: "a Texas Hold’em helper that says fold, call or raise; win odds at ±0.6 pts (30,000 deals), a learned layer trained on 543,000 simulated decisions." },
      { tool: "flight-deck", name: "Flight Deck", text: "a browser simulator of aircraft electrical, hydraulic, fuel and engine systems; six aircraft, checkrides." },
    ],
    link: { href: "/work#tools", label: "See the six tools" },
  },
  {
    id: "r-leap",
    short: "LEAP mentor",
    from: "2026-06",
    to: "2026-08",
    dates: "Jun–Aug 2026",
    category: "Leadership, service",
    org: "Learning Edge Academic Program",
    role: "LEAP Mentor",
    bullets: ["Mentored ~70 of 2,500 first-year students.", "Ran weekly study groups alongside instructors and staff."],
    site: { kind: "external", url: "https://success.psu.edu/leap", name: "Learning Edge Academic Program" },
  },
];

export const HONORS = [
  "Dean’s List, 4 of 4 semesters",
  "The President Walker Award",
  "Campus Dining Leadership Award",
] as const;

/** Old Note 2 table. PowerPoint: the résumé lists it with no scope (public/resume.pdf), so the cell stays empty ("—"). */
export const SKILLS: readonly { tool: string; scope: string | null }[] = [
  { tool: "Excel", scope: "modeling, pivots" },
  { tool: "Python", scope: "pandas, scikit-learn" },
  { tool: "SQL", scope: "basic" },
  { tool: "PowerPoint", scope: null },
  { tool: "Bloomberg", scope: "familiar" },
];

export const ALSO = [
  { title: "Consultant Training Program, Smeal", text: "Case structuring: framing a problem and testing a hypothesis." },
  { title: "Happy Valley Communications", text: "Marketing research for a client, on a team of five." },
] as const;
