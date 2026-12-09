import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";

import { keepRangesTogether } from "@/components/content/prose";
import { cn } from "@/lib/utils";

/**
 * Top of every page: h1 (22ch, balanced), optional lede (52ch, the only place a lede appears), optional
 * metadata line (small, muted; date ranges never break). No eyebrow: context goes in `meta`. `back` renders the
 * case-study back link above the title. `children` sit 32px under the block (actions, a definition list).
 * `<PageHeader title="Reading the News" lede="Does the news move the market, predictably?"
 *    meta="Quantitative research, class project for Data Science for Finance, Jan–May 2026"
 *    back={{ href: "/work", label: "Work" }} />`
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
  /** Home only: the name at display size (wdth 72). */
  display?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("pt-page-top", className)}>
      {back && (
        <p className="mb-6">
          <Link
            href={back.href}
            className="nav-link -mx-1 inline-flex items-center gap-1.5 rounded-sm px-1 type-small [&_svg]:size-4"
          >
            <ArrowLeft aria-hidden />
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
