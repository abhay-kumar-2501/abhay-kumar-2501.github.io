import type { Metadata, Viewport } from "next";

import { HashLinks } from "@/components/site/hash-links";
import { LiveWindowProvider } from "@/components/site/live-window";
import { PageTransition } from "@/components/site/page-transition";
import { RouteFocus } from "@/components/site/route-focus";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { ThemeProvider } from "@/components/site/theme";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { fontVariables } from "@/lib/fonts";
import { PERSON_JSON_LD, SITE_NAME, SITE_URL, shareDefaults } from "@/lib/metadata";
import { THEME_COLOR } from "@/lib/site";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: SITE_NAME },
  applicationName: SITE_NAME,
  referrer: "strict-origin-when-cross-origin",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  ...shareDefaults(),
};

// Light value in the HTML (the site default). A stored dark choice is applied by public/theme.js before
// hydration and kept in step by ThemeProvider.
export const viewport: Viewport = {
  themeColor: THEME_COLOR.light,
};

// Data block, not a script: the browser never executes application/ld+json, so script-src does not apply and
// postbuild does not hash it. "<" is escaped so the JSON can never close the element.
const personJsonLd = JSON.stringify(PERSON_JSON_LD).replace(/</g, "\\u003c");

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: public/theme.js sets data-theme and the "js" class on <html> before React hydrates.
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* Parser-blocking on purpose (no async/defer): sets data-theme before first paint and runs the
            anti-clickjacking guard. Same-origin file, so script-src 'self' covers it with no hash. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme.js" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: personJsonLd }} />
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
              {/* Page changes cross-fade <main> only (globals.css, "MOTION"); header and footer stay still. */}
              <PageTransition>
                <main id="main" tabIndex={-1} className="site-container flex-1">
                  {children}
                </main>
              </PageTransition>
              <SiteFooter />
              <RouteFocus />
              <HashLinks />
            </LiveWindowProvider>
            <Toaster />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
