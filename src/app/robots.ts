import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

// A static export needs the route pinned static.
export const dynamic = "force-static";

/** out/robots.txt: everything may be crawled. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
