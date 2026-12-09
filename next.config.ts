import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";

/**
 * When the content last changed: the HEAD commit's date (ISO 8601), so the footer's "Updated Month YYYY" tells the
 * truth about the content rather than about the build. Falls back to the build time outside a git checkout.
 */
function lastCommitDate(): string {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cI"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const iso = out.trim();
    if (iso && !Number.isNaN(Date.parse(iso))) return iso;
  } catch {
    // no git, shallow clone without history, etc.
  }
  return new Date().toISOString();
}

// Static export for GitHub Pages (custom domain at the root, so no basePath).
// The strict CSP is added after the build by scripts/postbuild.mjs (hashes of every inline script);
// a static export cannot send headers, so there is nothing to configure here for it.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: false,
  reactStrictMode: true,
  poweredByHeader: false,
  // Inlined at build time; read by SITE_UPDATED_LABEL in src/lib/site.ts.
  env: {
    SITE_UPDATED: lastCommitDate(),
  },
  // Phosphor is not on Next's default list; this keeps only the icons we import in the bundle and dev graph.
  experimental: {
    optimizePackageImports: ["@phosphor-icons/react"],
  },
};

export default nextConfig;
