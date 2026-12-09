"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { EMAIL } from "@/lib/site";

/**
 * The one copy-email control: ghost button "Copy email" with the Copy icon; after copying it reads "Copied" with a
 * Check for 2s. The label sits in a polite live region, so screen readers hear the change once. If the clipboard is
 * unavailable the label reads "Couldn't copy" for 2s. The hero and About show the address next to the button; where
 * it is not shown (the phone menu card), pass `showAddressOnFailure` and the address appears as selectable text after
 * the button once a copy fails, and stays, so it can be copied by hand. The label stays visible on every width.
 */
export function CopyEmailButton({
  className,
  showAddressOnFailure = false,
}: {
  className?: string;
  showAddressOnFailure?: boolean;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [everFailed, setEverFailed] = useState(false);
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
      setEverFailed(true);
    }
  }

  const copied = state === "copied";
  const button = (
    <Button variant="ghost" onClick={copy} className={className}>
      <span aria-hidden className="icon-swap">
        <Copy weight="bold" data-off={copied || undefined} />
        <Check weight="bold" data-off={!copied || undefined} />
      </span>
      <span aria-live="polite">{copied ? "Copied" : state === "failed" ? "Couldn't copy" : "Copy email"}</span>
    </Button>
  );
  if (!showAddressOnFailure || !everFailed) return button;
  return (
    <>
      {button}
      <span className="select-all text-foreground">{EMAIL}</span>
    </>
  );
}
