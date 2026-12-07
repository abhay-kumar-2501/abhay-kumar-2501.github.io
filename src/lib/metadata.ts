import type { Metadata } from "next";

import { SITE_NAME, SITE_URL } from "@/lib/site";

export { SITE_NAME, SITE_URL };
export const OG_IMAGE = "/og.png";

type PageMeta = {
  /** Full document title. Pattern (plan §9.5): "Abhay Kumar" on home, "{Page} – Abhay Kumar" elsewhere,
   *  e.g. "Record – Abhay Kumar". Use pageTitle("Record") to build it. */
  title: string;
  description: string;
  /** Clean path, e.g. "/work/sentiment". Used for the canonical URL and og:url. */
  path: string;
  /** Only when og:description differed from the meta description on the old page. */
  ogDescription?: string;
};

/**
 * Per-page metadata. Next merges metadata shallowly, so openGraph/twitter must be complete on every page
 * (a page-level openGraph object replaces the layout's, it does not extend it).
 */
export function pageMetadata({ title, description, path, ogDescription }: PageMeta): Metadata {
  const ogDesc = ogDescription ?? description;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      title,
      description: ogDesc,
      url: path,
      images: [{ url: OG_IMAGE }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: ogDesc,
      images: [OG_IMAGE],
    },
  };
}

/** "Record" -> "Record – Abhay Kumar" (en dash, plan §9.5). */
export function pageTitle(page: string): string {
  return `${page} – ${SITE_NAME}`;
}
