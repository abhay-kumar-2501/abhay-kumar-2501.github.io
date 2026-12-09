import { Schibsted_Grotesk, Source_Serif_4 } from "next/font/google";

/**
 * The one place the typefaces are chosen. Nothing else in the site names a family; type utilities read
 * --font-serif and --font-sans (globals.css).
 * - Source Serif 4 (opsz axis) for the name, headings, ledes and reading text. The browser maps CSS px to the
 *   optical-size axis (font-optical-sizing: auto), so the name gets the display cut and body the text cut.
 * - Schibsted Grotesk for interface text and data: nav, buttons, labels, the ledger, captions, tables, charts.
 * Both self-hosted at build time by next/font (font-src 'self'). Fallbacks are metric-matched (adjustFontFallback).
 */
const serif = Source_Serif_4({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-serif-family",
});

const sans = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-sans-family",
});

/** Class names for <html> that define the font CSS variables. */
export const fontVariables = `${serif.variable} ${sans.variable}`;
