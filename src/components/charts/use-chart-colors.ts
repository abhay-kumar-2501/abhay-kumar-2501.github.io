"use client";

import { useSyncExternalStore } from "react";

import { useTheme, type Theme } from "@/components/site/theme";

/**
 * Chart colours from the site's CSS custom properties, as concrete strings a canvas library can parse.
 *
 * Liveline only understands "#rgb", "#rrggbb" or "rgb()/rgba()" strings (anything else, including var(), oklch()
 * or named colours, silently becomes grey [128,128,128] inside its palette maths). So every token is read from
 * <html>, painted into a 1×1 canvas and read back as sRGB bytes: that handles hex, rgb(), hsl(), oklch(),
 * color-mix() and anything else the browser can paint. Undefined tokens fall back to the spec values below.
 */

export const CHART_TOKENS = [
  "--series-1",
  "--series-2",
  "--series-3",
  "--series-4",
  "--data-negative",
  "--data-neutral",
  "--grid",
  "--annotation",
  "--foreground",
  "--muted-foreground",
  "--text-subtle",
  "--background",
  "--border",
  "--border-strong",
  "--surface-raised",
] as const;

export type ChartToken = (typeof CHART_TOKENS)[number];
export type ChartColors = Record<ChartToken, string>;

/** The token values from the design spec, used for server render and when a token cannot be read. */
const FALLBACK: Record<Theme, ChartColors> = {
  light: {
    "--series-1": "#191e28",
    "--series-2": "#2f5da0",
    "--series-3": "#855412",
    "--series-4": "#26593e",
    "--data-negative": "#a3322c",
    "--data-neutral": "#62666d",
    "--grid": "#e4e1db",
    "--annotation": "#4f545d",
    "--foreground": "#191e28",
    "--muted-foreground": "#4f545d",
    "--text-subtle": "#636870",
    "--background": "#f8f4ec",
    "--border": "#d9d6d1",
    "--border-strong": "#7d7e80",
    "--surface-raised": "#fcfaf5",
  },
  dark: {
    "--series-1": "#ede9e1",
    "--series-2": "#87b3f4",
    "--series-3": "#e8b966",
    "--series-4": "#88cca5",
    "--data-negative": "#f27d72",
    "--data-neutral": "#9d9993",
    "--grid": "#20242a",
    "--annotation": "#bebab2",
    "--foreground": "#ede9e1",
    "--muted-foreground": "#bebab2",
    "--text-subtle": "#a29e96",
    "--background": "#0e131a",
    "--border": "#2b2f34",
    "--border-strong": "#707171",
    "--surface-raised": "#191e27",
  },
};

let probe: CanvasRenderingContext2D | null = null;

function hex2(n: number) {
  return n.toString(16).padStart(2, "0");
}

/**
 * Resolve any CSS colour string to "#rrggbb" (opaque) or "rgba(r, g, b, a)". Returns null when the browser
 * cannot parse it. Client only.
 */
export function resolveCssColor(value: string): string | null {
  const v = value.trim();
  if (!v || typeof document === "undefined") return null;
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  if (!probe) {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    probe = c.getContext("2d", { willReadFrequently: true });
  }
  const ctx = probe;
  if (!ctx) return null;
  // An invalid assignment leaves fillStyle unchanged, so test with two different sentinels.
  ctx.fillStyle = "#010203";
  ctx.fillStyle = v;
  const a = ctx.fillStyle;
  ctx.fillStyle = "#040506";
  ctx.fillStyle = v;
  if (a !== ctx.fillStyle) return null;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, alpha] = ctx.getImageData(0, 0, 1, 1).data;
  if (alpha === 255) return `#${hex2(r)}${hex2(g)}${hex2(b)}`;
  if (alpha === 0) return null;
  // Un-premultiplied by getImageData already; keep two decimals of alpha.
  return `rgba(${r}, ${g}, ${b}, ${Math.round((alpha / 255) * 100) / 100})`;
}

/** Read every chart token from <html> now (client only). */
export function readChartColors(theme: Theme): ChartColors {
  const fb = FALLBACK[theme];
  const cs = getComputedStyle(document.documentElement);
  const out = { ...fb };
  for (const t of CHART_TOKENS) {
    const resolved = resolveCssColor(cs.getPropertyValue(t));
    if (resolved) out[t] = resolved;
  }
  return out;
}

let cache: { key: string; value: { colors: ChartColors; theme: Theme } } | null = null;

function snapshot(theme: Theme) {
  // Tokens follow data-theme in the same style recalc; key the cache on the theme so a flip re-reads them.
  const key = `${theme}|${document.documentElement.getAttribute("style") ?? ""}`;
  if (!cache || cache.key !== key) cache = { key, value: { colors: readChartColors(theme), theme } };
  return cache.value;
}

const serverSnapshots: Record<Theme, { colors: ChartColors; theme: Theme }> = {
  light: { colors: FALLBACK.light, theme: "light" },
  dark: { colors: FALLBACK.dark, theme: "dark" },
};

/**
 * The resolved chart colours for the current site theme. Re-reads the tokens whenever `data-theme` flips
 * (useTheme re-renders on the flip; the snapshot cache is keyed on the theme). Server render and hydration use
 * the spec fallback for the theme.
 */
export function useChartColors(): { colors: ChartColors; theme: Theme } {
  const { theme } = useTheme();
  return useSyncExternalStore(
    noopSubscribe,
    () => snapshot(theme),
    () => serverSnapshots[theme],
  );
}

function noopSubscribe() {
  return () => {};
}
