/**
 * Site-wide constants: one source for names, URLs and contact details.
 * Import from here; never retype a URL or the email address in a page.
 */
import { MONTHS, MONTHS_LONG } from "./format";

export const SITE_NAME = "Abhay Kumar";
export const SITE_URL = "https://abhay-kumar.com";
export const LOCATION = "University Park, PA";

/**
 * Résumé, served from public/ (postbuild also keeps /resume.pdf as an alias). Text links say RESUME_LABEL and open
 * the PDF in a new tab; the one button per page says RESUME_BUTTON_LABEL and downloads it as RESUME_FILENAME.
 * Use <ResumeLink> / <ResumeButton> from @/components/site/resume rather than these directly.
 */
export const RESUME_FILENAME = "Abhay_Kumar_Resume.pdf";
export const RESUME_PATH = `/${RESUME_FILENAME}`;
export const RESUME_LABEL = "Résumé (PDF)";
export const RESUME_BUTTON_LABEL = "Download résumé (PDF)";

/**
 * When the site's content last changed: the HEAD commit date, set at build time by next.config.ts as
 * process.env.SITE_UPDATED (ISO 8601; build time when git is unavailable). Formatted in UTC so the label does not
 * depend on the build machine's zone. Footer: "Updated December 2026".
 */
const SITE_UPDATED = new Date(process.env.SITE_UPDATED ?? Date.now());
export const SITE_UPDATED_LABEL = `Updated ${MONTHS_LONG[SITE_UPDATED.getUTCMonth()]} ${SITE_UPDATED.getUTCFullYear()}`;

/**
 * The owner's photo for <Portrait> (@/components/content/portrait): a path under public/ (4:5, at least 320x400) and its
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

export type Currently = {
  /** ISO date (YYYY-MM-DD) this was last checked; shown as "As of Dec 9, 2026". Postbuild warns after 120 days. */
  asOf: string;
  /** One short sentence-case line: the footer's status line and the first line of About's "Currently". */
  statusLine: string;
  /** The term `studying` belongs to ("Spring 2027"); About labels the courses with it. */
  term: string;
  /** That term's finance and economics courses, in order, named as on the résumé. */
  studying: readonly string[];
  /** Something ongoing. Optional: About shows a "Working on" row only when it is set. */
  workingOn?: string;
  /** About's "Open to" row. */
  openTo: string;
};

/**
 * What I'm doing now. The footer's status line and About's "Currently" read only this. Update it
 * about once a term, and move asOf forward whenever any of it is checked.
 */
export const CURRENTLY: Currently = {
  asOf: "2026-12-09",
  statusLine: "Open to opportunities",
  term: "Spring 2027",
  studying: [
    "Advanced Financial Management",
    "Multinational Financial Management",
    "Corporate Finance Bootcamp (invited)",
    "Corporate Economics",
    "Statistical Foundations of Econometrics",
  ],
  //  The non-breaking hyphen (U+2011) in "full‑time" and the no-break space (U+00A0) in "research jobs" keep each whole.
  openTo: "Internships and full‑time roles, including startup and research jobs",
};

/** "2026-12-09" -> "Dec 9, 2026" (the meta date format; read as UTC so the build machine's zone never matters). */
export function formatMetaDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export type NavItem = { href: string; label: string };

/** Primary navigation, in order: the pill's segments and the phone menu's page rows. The order is also the page
 *  change's direction (pill-motion.ts, navTransition). */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/work", label: "Work" },
  { href: "/experience", label: "Experience" },
  { href: "/about", label: "About" },
];

/** Every page but the case studies (CASES), in reading order for the end-of-page "Next:" row. `veritas` is reached
 *  from its row on Work and is in no "Next:" row or pager. */
export const PAGES = {
  home: { href: "/", title: "Home" },
  work: { href: "/work", title: "Work" },
  veritas: { href: "/work/veritas", title: "Why did receivables grow faster than sales?" },
  experience: { href: "/experience", title: "Experience" },
  about: { href: "/about", title: "About" },
  colophon: { href: "/colophon", title: "Colophon" },
} as const satisfies Record<string, { href: string; title: string }>;

/** Case studies, in pager order. */
export const CASES = [
  { href: "/work/sentiment", title: "News Sentiment and the S&P\u00a0500" },
  { href: "/work/agents", title: "AI Agents in a Pricing Experiment" },
] as const;

/** theme-color meta per theme (= --background in globals.css; public/theme.js repeats the dark value). */
export const THEME_COLOR = { light: "#f8f4ec", dark: "#0e131a" } as const;
