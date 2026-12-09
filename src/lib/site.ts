/**
 * Site-wide constants: one source for names, URLs and contact details.
 * Import from here; never retype a URL or the email address in a page.
 */

export const SITE_NAME = "Abhay Kumar";
export const SITE_URL = "https://abhay-kumar.com";
export const LOCATION = "University Park, PA";

/** Résumé, served from public/. Text links say RESUME_LABEL; the one button per page says RESUME_BUTTON_LABEL. */
export const RESUME_PATH = "/resume.pdf";
export const RESUME_LABEL = "Résumé (PDF)";
export const RESUME_BUTTON_LABEL = "Download résumé (PDF)";

/** Same plain constant the old site used (site.js EMAIL). */
export const EMAIL = "codeabhay3@gmail.com";
export const EMAIL_HREF = `mailto:${EMAIL}`;

export const LINKEDIN_URL = "https://www.linkedin.com/in/abhay-kumar2501/";
export const GITHUB_URL = "https://github.com/abhay-kumar-2501";
export const REPO = "abhay-kumar-2501/abhay-kumar-2501.github.io";
export const REPO_URL = `https://github.com/${REPO}`;

export type NavItem = { href: string; label: string };

/** Primary navigation, in order. The wordmark is the home link, so Home is not listed. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/work", label: "Work" },
  { href: "/record", label: "Record" },
  { href: "/about", label: "About" },
];

/** Reading order for the end-of-page "Next: …" row. */
export const PAGES = {
  home: { href: "/", title: "Home" },
  work: { href: "/work", title: "Work" },
  record: { href: "/record", title: "The Record" },
  about: { href: "/about", title: "About" },
  colophon: { href: "/colophon", title: "Colophon" },
} as const satisfies Record<string, { href: string; title: string }>;

/** Case studies, in pager order. */
export const CASES = [
  { href: "/work/sentiment", title: "Reading the News" },
  { href: "/work/agents", title: "Agents at Market" },
] as const;

/** theme-color meta per theme (= --background in globals.css; public/theme.js repeats the dark value). */
export const THEME_COLOR = { light: "#f4f4ec", dark: "#131915" } as const;
