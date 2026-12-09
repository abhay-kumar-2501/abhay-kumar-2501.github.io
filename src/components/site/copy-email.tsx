"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { EMAIL } from "@/lib/site";

/**
 * The one copy-email control: ghost button "Copy email" with the Copy icon; after copying it reads
 * "Copied" with a Check for 2s and a toast says "Copied email address" (the toast is the one announcement; the
 * label change is not a live region, so screen readers hear it once). The label stays visible on every width.
 */
export function CopyEmailButton({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      toast.success("Copied email address");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. The address is " + EMAIL);
    }
  }

  return (
    <Button variant="ghost" onClick={copy} className={className}>
      <span aria-hidden className="icon-swap">
        <Copy weight="bold" data-off={copied || undefined} />
        <Check weight="bold" data-off={!copied || undefined} />
      </span>
      {copied ? "Copied" : "Copy email"}
    </Button>
  );
}
