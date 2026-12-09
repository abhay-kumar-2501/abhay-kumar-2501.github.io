import { Schibsted_Grotesk, Source_Serif_4 } from "next/font/google";

/**
 * The one place the typefaces are chosen. Nothing else in the site names a family; type utilities read
 * --font-serif and --font-sans (globals.css).
 * - Source Serif 4 (opsz axis) for the name, headings, ledes and reading text. The browser maps CSS px to the
 *   optical-size axis (font-optical-sizing: auto), so the name gets the display cut and body the text cut.
 * - Schibsted Grotesk for interface text and data: nav, buttons, labels, the ledger, captions, tables, charts.
 * - Italic is loaded for the serif only (the one <em> in running text), as its own instance with preload off (next/font cannot preload per style); the sans is upright only. Latin subset only,
 *   which covers the site's text (accents included) and keeps the preloads small.
 * Both self-hosted at build time by next/font (font-src 'self'). Fallbacks are metric-matched (adjustFontFallback).
 */
const serif = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-serif-family",
});

/** The true italic for the one <em> in running text. A separate instance so it is not preloaded on every page. */
const serifItalic = Source_Serif_4({
  subsets: ["latin"],
  style: "italic",
  axes: ["opsz"],
  display: "swap",
  preload: false,
  variable: "--font-serif-italic-family",
});

const sans = Schibsted_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans-family",
});

/** Class names for <html> that define the font CSS variables. */
export const fontVariables = `${serif.variable} ${serifItalic.variable} ${sans.variable}`;
