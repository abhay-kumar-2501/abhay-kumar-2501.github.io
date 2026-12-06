import type { Metadata, Viewport } from "next";

import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { LiveWindowProvider } from "@/components/site/live-window";
import { ThemeProvider } from "@/components/site/theme";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { archivo } from "@/lib/fonts";
import { OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/metadata";
import { THEME_COLOR } from "@/lib/site";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: SITE_NAME },
  applicationName: SITE_NAME,
  referrer: "strict-origin-when-cross-origin",
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }] },
  openGraph: { type: "website", images: [{ url: OG_IMAGE }] },
  twitter: { card: "summary_large_image", images: [OG_IMAGE] },
};

// Light value at build time; ThemeProvider rewrites it when the theme changes (no inline script).
export const viewport: Viewport = {
  themeColor: THEME_COLOR.light,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: public/theme.js sets data-theme and the "js" class on <html> before React hydrates.
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head>
        {/* Parser-blocking on purpose (no async/defer): sets data-theme before first paint and runs the
            anti-clickjacking guard. Same-origin file, so script-src 'self' covers it with no hash. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme.js" />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          data-print="hide"
          className="sr-only rounded-sm bg-primary px-4 py-2 type-small text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          Skip to content
        </a>
        <ThemeProvider>
          <TooltipProvider>
            <LiveWindowProvider>
              <SiteHeader />
              <main
                id="main"
                tabIndex={-1}
                className="site-container flex-1 outline-none"
              >
                {children}
              </main>
              <SiteFooter />
            </LiveWindowProvider>
            <Toaster />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
