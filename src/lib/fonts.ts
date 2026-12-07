import { Archivo } from "next/font/google";

/**
 * Archivo is the site's only family (design plan §4). The width axis is loaded so headings can use the narrow
 * cuts (wdth 72 display, 82 h1/h2, 62 large figures); weight is variable automatically. Self-hosted at build
 * time by next/font, so the browser never talks to Google (font-src 'self' covers it).
 *
 * Width is applied by the type utilities in globals.css (`type-display`, `type-h1` …) with `font-stretch: N%`;
 * the generated @font-face declares `font-stretch: 62% 125%`, so percentages drive the wdth axis directly.
 */
export const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-archivo",
});
