"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { EMAIL } from "@/lib/site";

/**
 * The one copy-email control: ghost button "Copy email" with the Copy icon; after copying it reads "Copied" with a
 * Check for 2s. The label sits in a polite live region, so screen readers hear the change once. If the clipboard is
 * unavailable the label reads "Couldn't copy" for 2s (the address is shown next to every copy of this button).
 * The label stays visible on every width.
 */
export function CopyEmailButton({ className }: { className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function settle(next: "copied" | "failed") {
    setState(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      settle("copied");
    } catch {
      settle("failed");
    }
  }

  const copied = state === "copied";
  return (
    <Button variant="ghost" onClick={copy} className={className}>
      <span aria-hidden className="icon-swap">
        <Copy weight="bold" data-off={copied || undefined} />
        <Check weight="bold" data-off={!copied || undefined} />
      </span>
      <span aria-live="polite">{copied ? "Copied" : state === "failed" ? "Couldn't copy" : "Copy email"}</span>
    </Button>
  );
}
