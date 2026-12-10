import type { MetadataRoute } from "next";

import { CASES, PAGES, SITE_URL } from "@/lib/site";

// A static export needs the route pinned static.
export const dynamic = "force-static";

/** out/sitemap.xml, built from the page list so it cannot drift from the routes. */
export default function sitemap(): MetadataRoute.Sitemap {
  const { home, work, record, about, colophon } = PAGES;
  return [home, work, ...CASES, record, about, colophon].map(({ href }) => ({
    url: href === "/" ? `${SITE_URL}/` : `${SITE_URL}${href}`,
  }));
}
