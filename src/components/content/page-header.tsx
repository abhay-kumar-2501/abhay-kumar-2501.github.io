import type { ReactNode } from "react";
import Link from "next/link";

import { keepRangesTogether } from "@/components/content/prose";
import { cn } from "@/lib/utils";

/**
 * Top of every page: h1 (20ch, balanced), optional lede (30rem, the only place a lede appears), optional
 * metadata line (small, muted; date ranges never break). No eyebrow: context goes in `meta`. `back` renders the
 * case-study back link above the title. `children` sit 32px under the block (actions, a definition list).
 * `<PageHeader title="News Sentiment and the S&P 500" lede="Can the tone of daily news predict the next day's S&P 500 return?"
 *    meta="Quantitative research, class project for Data Science for Finance, Jan to May 2026"
 *    back={{ href: "/work", label: "Back to Work" }} />`
 */
export function PageHeader({
  title,
  lede,
  meta,
  back,
  display = false,
  children,
  className,
}: {
  title: ReactNode;
  lede?: ReactNode;
  meta?: ReactNode;
  back?: { href: string; label: string };
  /** Home only: the name at display size. */
  display?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("pt-page-top", className)}>
      {back && (
        <p className="-mt-3 mb-3">
          <Link
            href={back.href}
            className="nav-link -mx-1 inline-flex min-h-11 items-center rounded-sm px-1 type-small hover:underline"
          >
            {back.label}
          </Link>
        </p>
      )}
      <h1 className={cn(display ? "type-display" : "type-h1", "max-w-h1")}>{title}</h1>
      {lede && <p className="mt-4 max-w-lede type-lede">{lede}</p>}
      {meta && <p className="mt-4 max-w-measure type-small text-muted-foreground">{keepRangesTogether(meta)}</p>}
      {children && <div className="mt-8">{children}</div>}
    </header>
  );
}
