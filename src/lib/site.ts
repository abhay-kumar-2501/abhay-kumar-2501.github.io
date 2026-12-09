/**
 * Site-wide constants: one source for names, URLs and contact details.
 * Import from here; never retype a URL or the email address in a page.
 */

export const SITE_NAME = "Abhay Kumar";
export const SITE_URL = "https://abhay-kumar.com";
export const LOCATION = "University Park, PA";

/**
 * Résumé, served from public/ (postbuild also keeps /resume.pdf as an alias). Text links say RESUME_LABEL and open
 * the PDF in a new tab; the one button per page says RESUME_BUTTON_LABEL and downloads it as RESUME_FILENAME.
 * Use <ResumeLink> / <ResumeButton> from @/components/site rather than these directly.
 */
export const RESUME_FILENAME = "Abhay_Kumar_Resume.pdf";
export const RESUME_PATH = `/${RESUME_FILENAME}`;
export const RESUME_LABEL = "Résumé (PDF)";
export const RESUME_BUTTON_LABEL = "Download résumé (PDF)";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * When the site's content last changed: the HEAD commit date, set at build time by next.config.ts as
 * process.env.SITE_UPDATED (ISO 8601; build time when git is unavailable). Formatted in UTC so the label does not
 * depend on the build machine's zone. Footer: "Updated December 2026".
 */
export const SITE_UPDATED = new Date(process.env.SITE_UPDATED ?? Date.now());
export const SITE_UPDATED_LABEL = `Updated ${MONTHS[SITE_UPDATED.getUTCMonth()]} ${SITE_UPDATED.getUTCFullYear()}`;

/**
 * The owner's photo for <Portrait> (@/components/content): a path under public/ (4:5, at least 320x400) and its
 * alt text. src stays null until the photo exists; Portrait then renders nothing.
 */
export const PORTRAIT: { src: string | null; alt: string } = {
  src: null,
  alt: "Abhay Kumar",
};

export const EMAIL = "codeabhay3@gmail.com";
export const EMAIL_HREF = `mailto:${EMAIL}`;

export const LINKEDIN_URL = "https://www.linkedin.com/in/abhay-kumar2501/";
export const GITHUB_URL = "https://github.com/abhay-kumar-2501";
/** A repository under the owner's GitHub account, by name. */
export const githubRepoUrl = (name: string) => `${GITHUB_URL}/${name}`;
export const REPO = "abhay-kumar-2501/abhay-kumar-2501.github.io";
export const REPO_URL = `https://github.com/${REPO}`;

/** The three open questions (the first is worded exactly as on Home), each linking to where it came from. About lists all three. */
export const QUESTIONS = [
  { text: "Is there a news-sentiment edge at intraday speed?", href: "/work/sentiment" },
  { text: "Where do AI agents behave like the people they stand in for, and where don't they?", href: "/work/agents" },
  { text: "What if the AI build-out doesn't pay off for index funds?", href: "/work#tools" },
] as const;

export type Now = {
  /** ISO date (YYYY-MM-DD) this was last checked; shown as "As of Dec 9, 2026". Postbuild warns after 120 days. */
  asOf: string;
  /** The header status line and the panel's top row. Keep it short: it must fit beside the nav at 768px. */
  line: string;
  /** This term's courses, in order (About keeps each one unbroken). */
  studying: readonly string[];
  /** Something ongoing. Optional: the panel and About show a "Working on" row only when it is set. */
  workingOn?: string;
  /** Index into QUESTIONS for the panel's "Asking" row. */
  asking: number;
  /** The panel's "Open to" row (the Home ledger's "Looking for" wording). */
  openTo: string;
};

/**
 * What I'm doing now. The header status line, the Menu sheet and About's "Currently" read only this. Update it
 * about once a term, and move asOf forward whenever any of it is checked.
 */
export const NOW: Now = {
  asOf: "2026-12-09",
  line: "Open to internships",
  studying: ["Security Analysis & Portfolio Management", "Game Theory", "Lean Six Sigma"],
  asking: 0,
  openTo: "Internships in finance, consulting and research",
};

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** "2026-12-09" -> "Dec 9, 2026" (the meta date format; read as UTC so the build machine's zone never matters). */
export function formatMetaDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export type NavItem = { href: string; label: string };

/** Primary navigation, in order. The wordmark is the home link, so Home is not listed. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/work", label: "Work" },
  { href: "/record", label: "Experience" },
  { href: "/about", label: "About" },
];

/** Reading order for the end-of-page "Next:" row. */
export const PAGES = {
  home: { href: "/", title: "Home" },
  work: { href: "/work", title: "Work" },
  record: { href: "/record", title: "Experience" },
  about: { href: "/about", title: "About" },
  colophon: { href: "/colophon", title: "Colophon" },
} as const satisfies Record<string, { href: string; title: string }>;

/** Case studies, in pager order. */
export const CASES = [
  { href: "/work/sentiment", title: "Reading the News" },
  { href: "/work/agents", title: "Agents at Market" },
] as const;

/** theme-color meta per theme (= --background in globals.css; public/theme.js repeats the dark value). */
export const THEME_COLOR = { light: "#f8f7f3", dark: "#151412" } as const;
