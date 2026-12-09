"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { Moon, Sun } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { IconTooltip } from "@/components/ui/tooltip";
import { THEME_COLOR } from "@/lib/site";
import { cn } from "@/lib/utils";

/*
 * Theme state lives on <html data-theme="light|dark">. public/theme.js sets it before first paint from
 * localStorage "ak-theme-2"; this module reads that attribute, toggles it, persists the choice to the same key,
 * and follows changes made in other tabs (the `storage` event). No inline script (strict CSP), no next-themes.
 * It also keeps <meta name="theme-color"> in step (the layout emits the light value).
 *
 * Canvas code: read colours with getComputedStyle(document.documentElement) at draw time and redraw when
 * `useTheme().theme` changes (or listen for the window "ak:theme" event, fired after every change).
 */

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "ak-theme-2";

function isTheme(v: unknown): v is Theme {
  return v === "light" || v === "dark";
}

function readTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

/**
 * A user-initiated switch cross-fades the whole page once (150ms, CSS in globals.css under html.theme-fade).
 * Instant when the browser has no View Transitions, the visitor prefers reduced motion or the tab is hidden.
 * The update callback applies `target()` (the latest requested theme), so a press during a running fade is never
 * lost; the browser may skip or abort a transition (another one started, page-fade running, tab hidden), which
 * rejects its promises, so every promise is handled.
 */
let switching = 0;

function applyThemeWithFade(target: () => Theme, done: () => void) {
  const root = document.documentElement;
  // data-theme-switching suppresses the 120ms colour transitions of links and buttons (globals.css) while the
  // theme changes, so controls do not animate a second time inside the fade (or at all on the instant path).
  // Fades can overlap (a second press during a fade aborts the running one); the attribute and the theme-fade
  // class stay until the last one has finished, so an earlier fade's end never strips them from a later one.
  switching += 1;
  root.dataset.themeSwitching = "";
  const settle = () => {
    switching = Math.max(0, switching - 1);
    if (switching > 0) return;
    delete root.dataset.themeSwitching;
    root.classList.remove("theme-fade");
  };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || document.visibilityState !== "visible" || typeof document.startViewTransition !== "function") {
    applyTheme(target());
    done();
    // Next frame, so the new colours are applied with transitions still off.
    requestAnimationFrame(settle);
    return;
  }
  root.classList.add("theme-fade");
  const vt = document.startViewTransition(() => applyTheme(target()));
  vt.updateCallbackDone.then(done, () => {
    applyTheme(target());
    done();
  });
  vt.ready.catch(() => {});
  vt.finished
    .catch(() => {})
    .finally(settle);
}

function persistTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode, blocked site data); the attribute still changes.
  }
}

// The attribute is the store: subscribe with a MutationObserver so every reader stays in sync no matter who
// changed it (this hook, theme.js, devtools, another tab via the storage listener below).
function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}

// Server render (and the hydration pass) assume light, the site default; the real value follows right after.
const getServerSnapshot = (): Theme => "light";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => Theme;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribe, readTheme, getServerSnapshot);
  // The theme a running fade is heading to. The attribute only changes inside the transition's update callback,
  // so a second press before then must toggle from the pending target, not from the attribute.
  const pending = useRef<Theme | null>(null);

  const setTheme = useCallback((next: Theme) => {
    pending.current = next;
    persistTheme(next);
    applyThemeWithFade(
      () => pending.current ?? next,
      () => {
        if (pending.current === readTheme()) pending.current = null;
      }
    );
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme = (pending.current ?? readTheme()) === "dark" ? "light" : "dark";
    setTheme(next);
    return next;
  }, [setTheme]);

  // Cross-tab sync: another tab wrote the key (or cleared storage).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== THEME_STORAGE_KEY) return;
      applyTheme(isTheme(e.newValue) ? e.newValue : "light");
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // theme-color meta + a window event for non-React listeners (canvas widgets). The hydration pass renders the
  // server snapshot ("light") even when the page is dark; skip it so listeners only ever hear the real theme.
  useEffect(() => {
    if (theme !== readTheme()) return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = THEME_COLOR[theme];
    window.dispatchEvent(new CustomEvent("ak:theme", { detail: { theme } }));
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, setTheme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}

/**
 * Header theme switch: ghost icon button, Moon while light is active, Sun while dark is active; label and
 * tooltip name the action. The icon is chosen by CSS from <html data-theme>, so it is right from the first frame
 * (the label follows right after hydration).
 */
export function ThemeButton({ className, labelled = false }: { className?: string; labelled?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  if (labelled) {
    // Mobile menu: icon plus a visible label naming the theme the button switches to.
    return (
      <Button variant="ghost" onClick={toggleTheme} className={cn("text-foreground", className)}>
        <ThemeIcons weight="bold" />
        {theme === "dark" ? "Light theme" : "Dark theme"}
      </Button>
    );
  }
  return (
    <IconTooltip label={label}>
      <Button variant="ghost" size="icon" aria-label={label} onClick={toggleTheme} className={className}>
        <ThemeIcons />
      </Button>
    </IconTooltip>
  );
}

/** Moon while light is active, Sun while dark is active, chosen by CSS from <html data-theme> (right from the first
 *  frame); the swap cross-fades with a slight blur (`icon-swap` in globals.css). */
function ThemeIcons({ weight = "regular" }: { weight?: "regular" | "bold" }) {
  return (
    <span aria-hidden className="icon-swap">
      <Moon weight={weight} data-theme-icon="light" />
      <Sun weight={weight} data-theme-icon="dark" />
    </span>
  );
}
