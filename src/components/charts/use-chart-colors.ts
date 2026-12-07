"use client";

import { useSyncExternalStore } from "react";

import { useTheme, type Theme } from "@/components/site/theme";

/**
 * Chart colours from the site's CSS custom properties, as concrete strings a canvas library can parse.
 *
 * Liveline only understands "#rgb", "#rrggbb" or "rgb()/rgba()" strings (anything else, including var(), oklch()
 * or named colours, silently becomes grey [128,128,128] inside its palette maths). So every token is read from
 * <html>, painted into a 1×1 canvas and read back as sRGB bytes: that handles hex, rgb(), hsl(), oklch(),
 * color-mix() and anything else the browser can paint. Undefined tokens fall back to the plan's values.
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

/** design-plan.md §3. Light is the documented fallback; dark is used when the dark theme is on. */
const FALLBACK: Record<Theme, ChartColors> = {
  light: {
    "--series-1": "#1b241f",
    "--series-2": "#2f62ac",
    "--series-3": "#945f0e",
    "--series-4": "#1b674c",
    "--data-negative": "#ae2e2a",
    "--data-neutral": "#676e68",
    "--grid": "#d9dace",
    "--annotation": "#49534c",
    "--foreground": "#1b241f",
    "--muted-foreground": "#49534c",
    "--text-subtle": "#5d665f",
    "--background": "#efefdf",
    "--border": "#d1d2c4",
    "--border-strong": "#78847a",
    "--surface-raised": "#f8f8f1",
  },
  dark: {
    "--series-1": "#eaeae1",
    "--series-2": "#87b3f4",
    "--series-3": "#e8b966",
    "--series-4": "#74d0aa",
    "--data-negative": "#f27d72",
    "--data-neutral": "#818882",
    "--grid": "#28302c",
    "--annotation": "#b9bcb3",
    "--foreground": "#eaeae1",
    "--muted-foreground": "#b9bcb3",
    "--text-subtle": "#9ba099",
    "--background": "#131915",
    "--border": "#2f3833",
    "--border-strong": "#656f68",
    "--surface-raised": "#1b221e",
  },
};

export function fallbackColors(theme: Theme): ChartColors {
  return FALLBACK[theme];
}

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
 * the plan's fallback for the theme.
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
