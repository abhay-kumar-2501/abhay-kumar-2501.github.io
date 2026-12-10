/**
 * The entries on the Experience page: dates, a short first-person summary and the organisation's official page. `from`/`to` are "YYYY-MM" and place
 * the bars on the timeline; `dates` is the visible date (see `dates()`), written as "Jan to May 2026" (design-v2 section 7a).
 */
import { formatRange, MONTHS } from "@/lib/format";

/** "2025-09" -> "Sep 2025"; "present" stays. */
const ym = (v: string) => {
  if (v === "present") return v;
  const [y, m] = v.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
};
/** The visible dates of an entry, from its own from/to so the two cannot drift. */
const dates = (from: string, to: string) => formatRange(ym(from), ym(to));

/**
 * The organisation's official page (opens in a new tab). `name` is the part of `org` that is linked; it must be a
 * substring of `org` ("Consultant Training Program" in "Consultant Training Program, Smeal College of Business").
 * Only official pages (psu.edu, thon.org, the club's own site); no page, no link.
 */
export type Site = { url: string; name: string };

/**
 * The Experience page's groups: Research, Employment (id `jobs`) and Campus involvement. Employment is the résumé's
 * Experience section, with the research assistant role listed under Research.
 */
export type Group = "research" | "jobs" | "involvement";

/** A summary piece: plain text, or a signed percentage (a fraction) that renders red when negative. */
export type SummaryPart = string | { percent: number };

export type Entry = {
  /** Element id: other pages link to /experience#<id>. Keep. */
  id: string;
  /** The Experience section it is listed under (see Group). */
  group: Group;
  /** Lane label on the timeline. */
  short: string;
  from: string;
  /** "present" for open-ended. */
  to: string;
  /** A single event: drawn as a mark, not a bar. */
  point?: boolean;
  dates: string;
  org: string;
  role: string;
  /** One or two plain first-person sentences ("At X, I ..."), every fact from the résumé kept. */
  summary?: string | readonly SummaryPart[];
  /** Muted context line after the summary. */
  note?: string;
  link?: { href: string; label: string };
  site?: Site;
};

/** Grouped by Group, newest first within each group (by end date). The timeline sorts its own copy by start. */
export const ENTRIES: readonly Entry[] = [
  {
    id: "r-agents",
    group: "research",
    short: "Research assistant",
    from: "2026-05",
    to: "2026-08",
    dates: dates("2026-05", "2026-08"),
    org: "Smeal College of Business",
    role: "Undergraduate Research Assistant",
    summary:
      "At Smeal, I replicated a published adverse-selection experiment in a Python pricing simulation, with four AI agents as the sellers. I implemented the pricing and market rules, then revised the design over 20+ trials after faculty feedback.",
    link: { href: "/work/agents", label: "Read the case study" },
    site: { url: "https://smeal.psu.edu/", name: "Smeal College of Business" },
  },
  {
    id: "r-sentiment",
    group: "research",
    short: "Sentiment study",
    from: "2026-01",
    to: "2026-05",
    dates: dates("2026-01", "2026-05"),
    org: "Class project, Data Science for Finance",
    role: "News Sentiment Analysis of S&P 500 Returns",
    summary: [
      "With a teammate, I tested in Python whether daily sentiment from about 6.5M news stories predicts the next day's S&P 500 return. The model was an Elastic Net on 15 features, tuned with cross-validation that kept the days in order. On 522 unseen trading days the strategy returned ",
      { percent: -0.1295 },
      " against ",
      { percent: 0.4709 },
      " for buy and hold.",
    ],
    link: { href: "/work/sentiment", label: "Read the case study" },
  },
  {
    id: "r-dining",
    group: "jobs",
    short: "Senior student manager",
    from: "2024-10",
    to: "present",
    dates: dates("2024-10", "present"),
    org: "Penn State Auxiliary and Business Services",
    role: "Senior Student Manager",
    summary:
      "At a campus dining facility with about 250 staff, I run shifts of 40+ employees at peak hours and build the schedules for 200+ weekly shifts from demand forecasts and labor costs. I also put together a standard onboarding for service, food safety and point-of-sale systems, and used it to train 25+ new hires.",
    site: { url: "https://www.abs.psu.edu/", name: "Penn State Auxiliary and Business Services" },
  },
  {
    id: "r-leap",
    group: "jobs",
    short: "LEAP mentor",
    from: "2026-06",
    to: "2026-08",
    dates: dates("2026-06", "2026-08"),
    org: "Learning Edge Academic Program (LEAP)",
    role: "LEAP Mentor",
    summary: "I mentored about 70 of the program's 2,500 first-year students and led weekly study groups with instructors and staff.",
    site: { url: "https://success.psu.edu/leap", name: "Learning Edge Academic Program (LEAP)" },
  },
  {
    id: "r-nmaa",
    group: "involvement",
    short: "Nittany Markets",
    from: "2025-09",
    to: "2026-05",
    dates: dates("2025-09", "2026-05"),
    org: "Nittany Markets Analysis Association",
    role: "Active Member",
    summary: "At general body meetings, I presented market outlooks on macro and equity trends to 100+ members.",
  },
  {
    id: "r-vita",
    group: "involvement",
    short: "VITA tax prep",
    from: "2025-09",
    to: "2026-05",
    dates: dates("2025-09", "2026-05"),
    org: "Penn State Volunteer Income Tax Assistance (VITA)",
    role: "Volunteer",
    summary: "I prepared federal and state tax returns for students and low-income residents, and assisted international filers.",
  },
  {
    id: "r-hvc",
    group: "involvement",
    short: "Happy Valley Comm",
    from: "2025-01",
    to: "2025-04",
    dates: dates("2025-01", "2025-04"),
    org: "Happy Valley Communications, Bellisario College of Communications",
    role: "Account Associate",
    summary:
      "In this student-run PR agency, a campus club, I researched a client's market and recommended campaigns on a team of five.",
    site: { url: "https://happyvalleycomm.org/", name: "Happy Valley Communications" },
  },
  {
    id: "r-ctp",
    group: "involvement",
    short: "Consultant training",
    from: "2025-01",
    to: "2025-04",
    dates: dates("2025-01", "2025-04"),
    org: "Consultant Training Program, Smeal College of Business",
    role: "Student",
    summary:
      "I completed a semester-long program on structuring cases, testing hypotheses and presenting to clients. In team cases, I worked from company financials and operating data to find what was driving a problem, and presented our recommendations.",
    // The program is run by members of the Nittany Lion Consulting Group (nlcgpsu.org/ctp, linked from Smeal).
    site: { url: "https://www.nlcgpsu.org/ctp", name: "Consultant Training Program" },
  },
  {
    id: "r-thon",
    group: "involvement",
    short: "THON 2025",
    from: "2024-10",
    to: "2025-02",
    dates: dates("2024-10", "2025-02"),
    org: "Penn State THON",
    role: "Administrative Lead, Dancer Relations Committee",
    summary:
      "I tracked action items and deliverables for our 28-member committee, one of THON's many, which supported 700+ dancers.",
    note: "THON 2025 raised $17.7M across the whole organization.",
    site: { url: "https://thon.org/", name: "Penn State THON" },
  },
];

export const HONORS = [
  "Dean's List, 4 of 4 semesters",
  "The President Walker Award",
  "Campus Dining Leadership Award",
] as const;

/**
 * Skills, the résumé's two lines in its order and wording (the PDF). PowerPoint has no stated scope there,
 * so it has no parentheses here.
 */
export const SKILLS = {
  technical: "Excel (modeling, pivots), Python (pandas, scikit-learn), SQL (basic), PowerPoint, Bloomberg (familiar)",
  analysis: "Corporate finance, labor cost analysis, regression and model validation, research writing",
} as const;
