// The site's Content-Security-Policy, delivered as <meta http-equiv> by scripts/postbuild.mjs (GitHub Pages
// cannot send headers). Adjust origins HERE. `{{SCRIPT_HASHES}}` is replaced per page with the sha256 hashes
// of that page's inline scripts. Never add 'unsafe-inline' or 'unsafe-eval' to script-src.
// Not expressible in a meta CSP (ignored there): frame-ancestors, report-uri/report-to, sandbox.
// Clickjacking is handled by the guard in public/theme.js instead.
export const CSP_POLICY_TEMPLATE = [
  "default-src 'self'",
  "script-src 'self' {{SCRIPT_HASHES}}",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  "media-src 'none'",
  "connect-src 'self'",
  "frame-src 'none'",
  "worker-src 'none'",
  "manifest-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

/** @param {string[]} hashes e.g. ["'sha256-abc='", ...] (already quoted) */
export function buildCsp(hashes) {
  const policy = CSP_POLICY_TEMPLATE.replace("{{SCRIPT_HASHES}}", hashes.join(" ")).replace(/ {2,}/g, " ").replace(/ ;/g, ";");
  if (/'unsafe-(inline|eval)'/.test(policy.match(/script-src[^;]*/)?.[0] ?? "")) {
    throw new Error("script-src must never contain 'unsafe-inline' or 'unsafe-eval'");
  }
  return policy;
}
