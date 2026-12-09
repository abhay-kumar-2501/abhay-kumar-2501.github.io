import { Archivo } from "next/font/google";

/**
 * The one place the typeface is chosen. To swap it: change the loader below (keep `variable: "--font-sans-family"`)
 * and, if the new family has no width axis, set the --font-width-* tokens in globals.css to 100%. Nothing else in
 * the site names the family; type utilities read --font-sans and the width tokens.
 *
 * Archivo: one variable family, weights 400 and 600 in use, width axis loaded so headings and figures can go
 * narrow (globals.css --font-width-*). Self-hosted at build time by next/font, so the browser never talks to Google
 * (font-src 'self' covers it). Italic is used once (<em> in Agents); the browser fetches it only there.
 * adjustFontFallback stays on (default), so the fallback is metric-matched and the first paint does not jump.
 */
const sans = Archivo({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-sans-family",
});

/** Class names for <html> that define the font CSS variables. */
export const fontVariables = sans.variable;
