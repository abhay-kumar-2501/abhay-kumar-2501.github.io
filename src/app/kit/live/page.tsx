import type { Metadata } from "next";

import { LiveButton, LiveWindowProvider, TryToolButton } from "@/components/site/live-window";
import { LIVE_PAGES, TOOLS } from "@/lib/tools";

// Temporary kit page for the live tool window. Not linked anywhere; remove before launch.
export const metadata: Metadata = {
  title: { absolute: "Live window kit" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <LiveWindowProvider>
      <h1 className="mb-4 text-2xl font-semibold">Live window kit</h1>

      <h2 className="mt-6 mb-2 font-semibold">Tools</h2>
      <ul className="flex flex-col gap-2">
        {TOOLS.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-3">
            <span className="w-28 font-medium">{t.name}</span>
            <TryToolButton toolId={t.id} />
            <span className="text-sm text-muted-foreground">
              {t.sameOrigin ? "same-origin subsite" : "third-party host"}
              {t.note ? " · note" : ""}
            </span>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 mb-2 font-semibold">Other pages</h2>
      <ul className="flex flex-col gap-2">
        {LIVE_PAGES.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            <span className="w-28 font-medium">{p.title}</span>
            <LiveButton request={p} aria-label={`${p.title} website (opens here, in a live window)`}>
              Website
            </LiveButton>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 mb-2 font-semibold">Refused (not on the allowlist)</h2>
      <p className="flex items-center gap-3">
        <span className="w-28 font-medium">example.com</span>
        <LiveButton request={{ title: "Example", url: "https://example.com/" }}>Example site</LiveButton>
        <span className="text-sm text-muted-foreground">renders as a plain new-tab link</span>
      </p>
    </LiveWindowProvider>
  );
}
