/**
 * The entries on the Experience page: dates, one short first-person sentence and the organisation's official page.
 * `from`/`to` are "YYYY-MM"; `dates` is the visible date (see `dates()`), written as "Jan to May 2026" (design-v2
 * section 7a). The research entries have no summary: Work and the case studies hold it.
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
 * substring of `org` ("Consultant Training Program" in "Smeal College of Business, Consultant Training Program").
 * Only official pages (psu.edu, thon.org, the club's own site); no page, no link.
 */
type Site = { url: string; name: string };

/**
 * The Experience page's groups: Research, Employment (id `jobs`) and Campus involvement. Employment is the résumé's
 * Experience section, with the research assistant role listed under Research.
 */
export type Group = "research" | "jobs" | "involvement";

export type Entry = {
  /** Element id: other pages link to /experience#<id>. Keep. */
  id: string;
  /** The Experience section it is listed under (see Group). */
  group: Group;
  from: string;
  /** "present" for open-ended. */
  to: string;
  dates: string;
  org: string;
  role: string;
  /** One plain first-person sentence ("At X, I ..."); the rest is on the résumé. */
  summary?: string;
  link?: { href: string; label: string };
  site?: Site;
};

/** Grouped by Group, newest first within each group (by end date). */
export const ENTRIES: readonly Entry[] = [
  {
    id: "r-agents",
    group: "research",
    from: "2026-05",
    to: "2026-08",
    dates: dates("2026-05", "2026-08"),
    org: "Smeal College of Business",
    role: "Undergraduate Research Assistant",
    link: { href: "/work/agents", label: "Read the case study" },
    site: { url: "https://smeal.psu.edu/", name: "Smeal College of Business" },
  },
  {
    id: "r-sentiment",
    group: "research",
    from: "2026-01",
    to: "2026-05",
    dates: dates("2026-01", "2026-05"),
    org: "Class project, Data Science for Finance",
    role: "News Sentiment Analysis of S&P 500 Returns",
    link: { href: "/work/sentiment", label: "Read the case study" },
  },
  {
    id: "r-dining",
    group: "jobs",
    from: "2024-10",
    to: "present",
    dates: dates("2024-10", "present"),
    org: "Penn State Auxiliary and Business Services",
    role: "Senior Student Manager",
    summary:
      "At a campus dining facility with about 250 staff, I run shifts of 40+ employees at peak hours and build the schedules for 200+ weekly shifts from demand forecasts and labor costs.",
    site: { url: "https://www.abs.psu.edu/", name: "Penn State Auxiliary and Business Services" },
  },
  {
    id: "r-leap",
    group: "jobs",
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
    from: "2025-01",
    to: "2025-04",
    dates: dates("2025-01", "2025-04"),
    org: "Bellisario College of Communications, Happy Valley Communications",
    role: "Account Associate",
    summary: "On a team of five, I researched a client's market and recommended campaigns.",
    site: { url: "https://happyvalleycomm.org/", name: "Happy Valley Communications" },
  },
  {
    id: "r-ctp",
    group: "involvement",
    from: "2025-01",
    to: "2025-04",
    dates: dates("2025-01", "2025-04"),
    org: "Smeal College of Business, Consultant Training Program",
    role: "Student",
    summary:
      "I completed a semester-long program on structuring cases, testing hypotheses and presenting to clients.",
    // The program is run by members of the Nittany Lion Consulting Group (nlcgpsu.org/ctp, linked from Smeal).
    site: { url: "https://www.nlcgpsu.org/ctp", name: "Consultant Training Program" },
  },
  {
    id: "r-thon",
    group: "involvement",
    from: "2024-10",
    to: "2025-02",
    dates: dates("2024-10", "2025-02"),
    org: "Penn State THON",
    role: "Administrative Lead, Dancer Relations Committee",
    summary:
      "I tracked action items and deliverables for the 28-member committee supporting 700+ dancers.",
    site: { url: "https://thon.org/", name: "Penn State THON" },
  },
];
