import type { ComponentProps } from "react";
import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";

import { Button } from "@/components/ui/button";
import { RESUME_BUTTON_LABEL, RESUME_FILENAME, RESUME_LABEL, RESUME_PATH } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * "Résumé (PDF)" text link: opens the PDF in a new tab. No arrow icon (it is our own file), a hidden
 * "(opens in a new tab)". `tone="prose"` (default) is the green underlined link; `tone="quiet"` is the nav/footer
 * style. Pass `className` for the type size (the header and footer use `type-small`).
 * `<ResumeLink />`, `<ResumeLink tone="quiet" className="type-small" />`
 */
export function ResumeLink({
  tone = "prose",
  className,
  ...props
}: Omit<ComponentProps<"a">, "href" | "target" | "rel" | "children"> & { tone?: "prose" | "quiet" }) {
  return (
    <a
      href={RESUME_PATH}
      target="_blank"
      rel="noopener"
      className={cn(tone === "prose" ? "link" : "nav-link", "rounded-[2px]", className)}
      {...props}
    >
      {RESUME_LABEL}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/**
 * "Download résumé (PDF)": the one primary button per page (Home hero, Experience header). Downloads the file
 * as RESUME_FILENAME, with the 20px DownloadSimple icon (bold, to match the 600 label) left of the label.
 * `<ResumeButton className="w-full sm:w-auto" />`
 */
export function ResumeButton({ className }: { className?: string }) {
  return (
    <Button asChild className={className}>
      <a href={RESUME_PATH} download={RESUME_FILENAME}>
        <DownloadSimple aria-hidden weight="bold" className="size-5" />
        {RESUME_BUTTON_LABEL}
      </a>
    </Button>
  );
}
