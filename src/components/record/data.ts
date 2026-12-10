/**
 * The entries on the Experience page: dates, a short first-person summary and organisation websites. `from`/`to` are "YYYY-MM" and place
 * the bars on the timeline; `dates` is the visible date (see `dates()`), written as "Jan to May 2026" (design-v2 section 7a).
 */
import { formatSigned } from "@/components/content/figures";
import { formatRange } from "@/lib/format";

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

export type Entry = {
  /** Element id: other pages link to /experience#<id>. Keep. */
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
    org: "Penn State Auxiliary and Business Services",
    role: "Senior Student Manager",
    summary:
      "At a campus dining facility with about 250 staff, I direct 40+ employees per shift during peak service hours. I control labor spend across 200+ weekly shifts by building schedules from demand forecasts and cost analysis. I also standardized onboarding for service, food safety and point-of-sale systems and trained 25+ new hires with it.",
    site: {
      url: "https://liveon.psu.edu/university-park/dining",
      name: "Penn State Auxiliary and Business Services",
    },
  },
  {
    id: "r-thon",
    short: "THON 2025",
    from: "2024-10",
    to: "2025-02",
    dates: dates("2024-10", "2025-02"),
    category: "Leadership, service",
    org: "Penn State THON",
    role: "Administrative Lead, Dancer Relations Committee",
    summary:
      "I tracked action items and deliverables for our 28-member committee, one of THON's many, which supported 700+ dancers.",
    note: "THON 2025 raised $17.7M across the whole organization.",
    site: { url: "https://thon.org/", name: "Penn State THON" },
  },
  {
    id: "r-ctp",
    short: "Consultant training",
    from: "2025-01",
    to: "2025-04",
    dates: dates("2025-01", "2025-04"),
    category: "Training",
    org: "Consultant Training Program, Smeal College of Business",
    role: "Student",
    summary:
      "I completed a semester-long program in case structuring, hypothesis-driven analysis and client communication. In team cases, I diagnosed root causes from company financials and operational data and presented recommendations.",
  },
  {
    id: "r-hvc",
    short: "Account associate",
    from: "2025-01",
    to: "2025-04",
    dates: dates("2025-01", "2025-04"),
    category: "Work",
    org: "Happy Valley Communications, Bellisario College of Communications",
    role: "Account Associate",
    summary:
      "On a cross-functional team of five, I delivered client marketing research and campaign recommendations.",
  },
  {
    id: "r-nmaa",
    short: "Nittany Markets",
    from: "2025-09",
    to: "2026-05",
    dates: dates("2025-09", "2026-05"),
    category: "Club",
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
    org: "Penn State Volunteer Income Tax Assistance (VITA)",
    role: "Volunteer",
    summary: "I prepared federal and state tax returns for students and low-income residents, and assisted international filers.",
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
    summary: `With a teammate, I tested in Python whether daily sentiment from about 6.5M news stories predicts the next day's S&P 500 return. The model was an Elastic Net on 15 features, tuned with cross-validation that kept the days in order. On 522 unseen trading days the strategy returned ${formatSigned("-12.95%")} against +47.09% for buy and hold.`,
    link: { href: "/work/sentiment", label: "Read the case study" },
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
    summary:
      "On my own I've built six tools, from a merger-savings check to an aircraft-systems simulator.",
    link: { href: "/work#tools", label: "See the six tools" },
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
      "At Smeal, I replicated a published adverse-selection experiment in a Python pricing simulation, with four AI agents as the sellers. I implemented the pricing and market rules, then strengthened the design over 20+ trials, revising it after faculty feedback.",
    link: { href: "/work/agents", label: "Read the case study" },
    site: { url: "https://smeal.psu.edu/", name: "Smeal College of Business" },
  },
  {
    id: "r-leap",
    short: "LEAP mentor",
    from: "2026-06",
    to: "2026-08",
    dates: dates("2026-06", "2026-08"),
    category: "Leadership, service",
    org: "Learning Edge Academic Program (LEAP)",
    role: "LEAP Mentor",
    summary: "I mentored about 70 of 2,500 first-year students, leading weekly study groups with instructors and staff.",
    site: { url: "https://success.psu.edu/leap", name: "Learning Edge Academic Program (LEAP)" },
  },
];

/** An entry's summary by id, so a fact repeated on another page (Work's "Other experience") reads the same. */
export function entrySummary(id: string): string {
  const s = ENTRIES.find((e) => e.id === id)?.summary;
  if (!s) throw new Error(`No Experience entry with a summary: ${id}`);
  return s;
}

/** The Home hero's credentials line under the intro: the honors in words, commas only (no "x2"). Same facts as HONORS. */
export const CREDENTIALS = "Dean's List every semester so far, The President Walker Award, Campus Dining Leadership Award";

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
