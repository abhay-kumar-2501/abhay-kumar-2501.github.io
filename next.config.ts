import type { NextConfig } from "next";

// Static export for GitHub Pages (custom domain at the root, so no basePath).
// The strict CSP is added after the build by scripts/postbuild.mjs (hashes of every inline script);
// a static export cannot send headers, so there is nothing to configure here for it.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: false,
  reactStrictMode: true,
  poweredByHeader: false,
  // Phosphor is not on Next's default list; this keeps only the icons we import in the bundle and dev graph.
  experimental: {
    optimizePackageImports: ["@phosphor-icons/react"],
  },
};

export default nextConfig;
