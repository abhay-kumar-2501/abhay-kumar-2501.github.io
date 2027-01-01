import type { MetadataRoute } from "next";

import { CASES, PAGES, SITE_URL } from "@/lib/site";

// A static export needs the route pinned static.
export const dynamic = "force-static";

/** out/sitemap.xml, built from the page list so it cannot drift from the routes. Each URL is written exactly as
 *  the page's canonical link (pageMetadata, resolved against metadataBase): no trailing slash, so Home is the bare
 *  origin. */
export default function sitemap(): MetadataRoute.Sitemap {
  const { home, work, veritas, experience, about, colophon } = PAGES;
  return [home, work, ...CASES, veritas, experience, about, colophon].map(({ href }) => ({
    url: href === "/" ? SITE_URL : `${SITE_URL}${href}`,
  }));
}
