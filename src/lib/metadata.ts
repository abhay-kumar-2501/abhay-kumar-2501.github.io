import type { Metadata } from "next";
import type { Person, WithContext } from "schema-dts";

import { GITHUB_URL, LINKEDIN_URL, SITE_NAME, SITE_URL } from "@/lib/site";

/** A share picture in public/, 1200x630, drawn by scripts/brand-assets.mjs. `alt` says what is in it. */
type ShareImage = { url: string; width: number; height: number; alt: string };

/** Every page's picture unless it passes its own `image`. */
const OG_IMAGE: ShareImage = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "Abhay Kumar. Finance and economics, Penn State, class of 2028. Under the name, many fine lines rise from the left, meet at one point in the middle and open out again to the right, with one gold line among them.",
};

/** The sentiment study's picture: the question, never the result. */
export const OG_SENTIMENT: ShareImage = {
  url: "/og-sentiment.png",
  width: 1200,
  height: 630,
  alt: "Can news sentiment beat buy and hold? By Abhay Kumar and Mohammed Almasbah. A chart of two lines, buy and hold and our strategy, that cross several times and stop partway, at a point where they meet.",
};

type PageMeta = {
  /** Full document title. "Abhay Kumar" on home, "{Page} | Abhay Kumar" elsewhere: build it with pageTitle(). */
  title: string;
  /** Plain sentences, no dashes or ellipses. Used for the meta, Open Graph and Twitter descriptions alike. */
  description: string;
  /** Clean path, e.g. "/work/sentiment". Used for the canonical URL and og:url. */
  path: string;
  /** "article" for case studies; "website" (default) for everything else. */
  type?: "website" | "article";
  /** The page's own share picture, for Open Graph and Twitter alike; og.png when left out. */
  image?: ShareImage;
};

/** Open Graph and Twitter fields shared by every page (the layout uses them too). */
export function shareDefaults(type: "website" | "article" = "website", image: ShareImage = OG_IMAGE) {
  return {
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: "en_US",
      images: [image],
    },
    twitter: {
      card: "summary_large_image" as const,
      images: [{ url: image.url, alt: image.alt }],
    },
  } satisfies Metadata;
}

/**
 * Per-page metadata. Next merges metadata shallowly, so openGraph/twitter must be complete on every page
 * (a page-level openGraph object replaces the layout's, it does not extend it).
 * `export const metadata = pageMetadata({ title: pageTitle("Experience"), description: "...", path: "/experience" });`
 */
export function pageMetadata({ title, description, path, type = "website", image }: PageMeta): Metadata {
  const share = shareDefaults(type, image);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { ...share.openGraph, title, description, url: path },
    twitter: { ...share.twitter, title, description },
  };
}

/** "Work" -> "Work | Abhay Kumar". Every page title goes through this, except home ("Abhay Kumar"). */
export function pageTitle(page: string): string {
  return `${page} | ${SITE_NAME}`;
}

/**
 * Person structured data, rendered once in the root layout as an application/ld+json data block (never executed,
 * so the CSP's script-src does not apply). Only facts already on the site; no email or phone.
 */
export const PERSON_JSON_LD: WithContext<Person> = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: SITE_NAME,
  url: SITE_URL,
  sameAs: [LINKEDIN_URL, GITHUB_URL],
  affiliation: { "@type": "CollegeOrUniversity", name: "The Pennsylvania State University" },
  knowsAbout: ["Finance", "Economics"],
};
