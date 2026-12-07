"use client";

/**
 * The live tool window: a dialog that frames one of the owner's tools (or THON / Smeal) in a sandboxed iframe.
 * Ported from assets/js/live-dialog.js. URL policy lives in src/lib/tools.ts (resolveLiveTarget).
 *
 * - The iframe exists only while the window is open: it is rendered from `open` state, not from the dialog's
 *   presence, so it is removed the moment the window closes (even while the close animation runs).
 * - Each open and each reload bumps a counter that keys the iframe, so a quick close-and-reopen or a reload can
 *   never leave a stale frame or a stale loading state (the old code's race guard, made structural).
 * - Focus returns to the opener (the element passed in, else whatever had focus when the window opened).
 */

import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { AppWindow, ArrowClockwise, ArrowSquareOut, CircleNotch, LockSimple, X } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { resolveLiveTarget, toolById, toolRequest, type LiveRequest, type LiveTarget } from "@/lib/tools";

type Opener = HTMLElement | null | undefined;

type LiveWindowApi = {
  /** Open a registry tool by id. Returns false if the id is unknown. */
  openTool: (id: string, opener?: Opener) => boolean;
  /** Open any allowlisted https URL. Returns false (and opens nothing) when resolveLiveTarget refuses it. */
  openLive: (req: LiveRequest & { opener?: Opener }) => boolean;
};

const LiveWindowContext = React.createContext<LiveWindowApi | null>(null);

export function useLiveWindow(): LiveWindowApi {
  const ctx = React.useContext(LiveWindowContext);
  if (!ctx) throw new Error("useLiveWindow must be used inside <LiveWindowProvider>");
  return ctx;
}

const SLOW_MS = 8000;

type State = { open: boolean; target: LiveTarget | null; frameKey: number };

export function LiveWindowProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<State>({ open: false, target: null, frameKey: 0 });
  const [loadedKey, setLoadedKey] = React.useState(-1);
  const [slowKey, setSlowKey] = React.useState(-1);
  const openerRef = React.useRef<HTMLElement | null>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);

  const show = React.useCallback((target: LiveTarget, opener: Opener) => {
    const active = typeof document !== "undefined" ? document.activeElement : null;
    openerRef.current = opener ?? (active instanceof HTMLElement && active !== document.body ? active : null);
    setState((s) => ({ open: true, target, frameKey: s.frameKey + 1 }));
  }, []);

  const api = React.useMemo<LiveWindowApi>(
    () => ({
      openLive: ({ opener, ...req }) => {
        const target = resolveLiveTarget(req);
        if (!target) return false;
        show(target, opener);
        return true;
      },
      openTool: (id, opener) => {
        const tool = toolById(id);
        const target = tool && resolveLiveTarget(toolRequest(tool));
        if (!target) return false;
        show(target, opener);
        return true;
      },
    }),
    [show],
  );

  const reload = () => setState((s) => ({ ...s, frameKey: s.frameKey + 1 }));
  const onOpenChange = (open: boolean) => {
    if (!open) setState((s) => ({ ...s, open: false }));
  };

  const { open, target, frameKey } = state;
  const loading = open && loadedKey !== frameKey;

  // After 8 s without a load event, say it is still waking (the old "Still waking … up" line).
  React.useEffect(() => {
    if (!loading) return;
    const t = window.setTimeout(() => setSlowKey(frameKey), SLOW_MS);
    return () => window.clearTimeout(t);
  }, [loading, frameKey]);

  const status = !target
    ? ""
    : loading
      ? slowKey === frameKey
        ? `Still waking ${target.title} up…`
        : `Loading ${target.title}…`
      : "";

  return (
    <LiveWindowContext.Provider value={api}>
      {children}
      <Dialog open={open} onOpenChange={onOpenChange}>
        {target && (
          <DialogPortal>
            <DialogOverlay className="backdrop-blur-none supports-backdrop-filter:backdrop-blur-none" />
            <DialogPrimitive.Content
              ref={contentRef}
              data-slot="live-window"
              tabIndex={-1}
              // Focus the window itself rather than its first button, so no tooltip pops up on open.
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                contentRef.current?.focus();
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                const el = openerRef.current;
                if (el && el.isConnected) el.focus();
              }}
              className={cn(
                "fixed top-1/2 left-1/2 z-50 flex -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden outline-none",
                "h-dvh w-screen rounded-none bg-card text-card-foreground",
                "sm:h-[min(820px,calc(100dvh-48px))] sm:w-[min(1200px,calc(100vw-48px))] sm:rounded-[12px] sm:border sm:border-border",
                "shadow-[0_1px_2px_oklch(0.25_0.016_160/0.06),0_12px_32px_-12px_oklch(0.25_0.016_160/0.22)]",
                "dark:shadow-[0_0_0_1px_oklch(0.33_0.014_160),0_16px_40px_-12px_oklch(0_0_0/0.55)]",
                // Motion (design plan §8): open 180 ms ease-out, opacity + 8px rise; close 120 ms ease-in.
                "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-2 data-[state=open]:duration-180 data-[state=open]:ease-out",
                "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom-2 data-[state=closed]:duration-120 data-[state=closed]:ease-in",
                // Reduced motion: no translate, opacity only, 80 ms.
                "motion-reduce:data-[state=open]:slide-in-from-bottom-0 motion-reduce:data-[state=closed]:slide-out-to-bottom-0 motion-reduce:data-[state=open]:duration-80 motion-reduce:data-[state=closed]:duration-80",
              )}
            >
              <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border pr-2 pl-4">
                <DialogTitle className="shrink-0 truncate text-sm leading-none font-semibold">{target.title}</DialogTitle>
                <div className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-sm bg-muted px-2 text-sm text-muted-foreground">
                  <LockSimple size={14} aria-hidden="true" className="shrink-0" />
                  <span className="sr-only">Address: </span>
                  <span className="truncate" translate="no">
                    {target.display}
                  </span>
                </div>
                <IconButton label="Reload" onClick={reload}>
                  <ArrowClockwise size={18} aria-hidden="true" />
                </IconButton>
                <IconButton label="Open in a new tab" ariaLabel={`Open ${target.title} in a new tab`} href={target.openUrl}>
                  <ArrowSquareOut size={18} aria-hidden="true" />
                </IconButton>
                <DialogPrimitive.Close asChild>
                  <IconButton label="Close" ariaLabel="Close the live window">
                    <X size={18} aria-hidden="true" />
                  </IconButton>
                </DialogPrimitive.Close>
              </div>

              <DialogDescription className={cn("shrink-0 border-b border-border px-4 py-2 text-sm text-muted-foreground", !target.note && "sr-only")}>
                {target.note ? (
                  <>
                    {target.note} If it stalls,{" "}
                    <a
                      href={target.openUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline underline-offset-[0.2em]"
                    >
                      open it in a new tab
                    </a>
                    .
                  </>
                ) : (
                  `${target.title}, running live in a window on this page.`
                )}
              </DialogDescription>

              <div className="relative min-h-0 flex-1 bg-background">
                {loading && (
                  <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <CircleNotch size={16} aria-hidden="true" className="animate-spin [animation-duration:900ms]" />
                    <span role="status">{status}</span>
                  </div>
                )}
                {open && (
                  <iframe
                    key={frameKey}
                    src={target.src}
                    title={`${target.title} — live app`}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    sandbox={target.sandbox}
                    allow={target.allow}
                    onLoad={() => setLoadedKey(frameKey)}
                    className={cn("absolute inset-0 size-full border-0", loading && "opacity-0")}
                  />
                )}
              </div>
            </DialogPrimitive.Content>
          </DialogPortal>
        )}
      </Dialog>
    </LiveWindowContext.Provider>
  );
}

type IconButtonProps = Omit<React.ComponentProps<"button">, "children"> & {
  label: string;
  ariaLabel?: string;
  href?: string;
  children: React.ReactNode;
};

/** A 32px ghost icon button with a tooltip. Renders a new-tab link when given an href. */
function IconButton({ label, ariaLabel, href, children, ...props }: IconButtonProps) {
  const cls = "size-8 shrink-0 rounded-sm text-foreground";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {href ? (
          <Button asChild variant="ghost" size="icon" className={cls}>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={ariaLabel ?? label}>
              {children}
            </a>
          </Button>
        ) : (
          <Button type="button" variant="ghost" size="icon" className={cls} aria-label={ariaLabel ?? label} {...props}>
            {children}
          </Button>
        )}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** "Try it here": opens a registry tool in the live window. */
export function TryToolButton({
  toolId,
  className,
  children,
}: {
  toolId: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const { openTool } = useLiveWindow();
  const ref = React.useRef<HTMLButtonElement>(null);
  const tool = toolById(toolId);
  if (!tool) return null;
  return (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      aria-haspopup="dialog"
      aria-label={`Try ${tool.name} here, in a live window`}
      className={className}
      onClick={() => openTool(toolId, ref.current)}
    >
      <AppWindow size={16} aria-hidden="true" />
      {children ?? "Try it here"}
    </Button>
  );
}

/**
 * Opens any live target (e.g. THON, Smeal) in the window. When resolveLiveTarget refuses the URL, it renders a
 * plain new-tab link instead (only for https URLs; anything else renders the label as text).
 */
export function LiveButton({
  request,
  children,
  className,
  "aria-label": ariaLabel,
}: {
  request: LiveRequest;
  children: React.ReactNode;
  className?: string;
  "aria-label"?: string;
}) {
  const { openLive } = useLiveWindow();
  const ref = React.useRef<HTMLButtonElement>(null);
  const allowed = resolveLiveTarget(request) !== null;
  if (!allowed) {
    const href = request.openUrl ?? request.url;
    let safe: string | null = null;
    try {
      safe = new URL(href).protocol === "https:" ? href : null;
    } catch {
      safe = null;
    }
    if (!safe) return <span className={className}>{children}</span>;
    return (
      <a href={safe} target="_blank" rel="noopener noreferrer" className={cn("text-primary underline", className)}>
        {children}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  return (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      aria-haspopup="dialog"
      aria-label={ariaLabel}
      className={className}
      onClick={() => openLive({ ...request, opener: ref.current })}
    >
      <AppWindow size={16} aria-hidden="true" />
      {children}
    </Button>
  );
}
