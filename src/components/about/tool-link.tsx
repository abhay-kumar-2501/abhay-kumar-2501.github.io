"use client";

import type { MouseEvent } from "react";

import { useLiveWindow } from "@/components/site/live-window";
import { toolById, type ToolId } from "@/lib/tools";

/**
 * An inline prose link to one of the owner's tools that opens it in the live window, as the old `.ab-tool` links
 * did (live-dialog.js intercepted them). Without JS, or with a modifier key / middle click, it is a plain link
 * to the tool's site.
 */
export function ToolLink({ toolId, children }: { toolId: ToolId; children: string }) {
  const { openTool } = useLiveWindow();
  const tool = toolById(toolId);
  if (!tool) return <>{children}</>;

  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (openTool(toolId, e.currentTarget)) e.preventDefault();
  }

  return (
    <a
      href={tool.open}
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={`${children}: ${tool.name}, opens in a live window`}
      className="link rounded-[2px]"
    >
      {children}
    </a>
  );
}
