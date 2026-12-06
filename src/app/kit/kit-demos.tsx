"use client";

import { useEffect, useState } from "react";
import { ArrowClockwise, ArrowCounterClockwise } from "@phosphor-icons/react";
import { toast } from "sonner";

import { useTheme } from "@/components/site/theme";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SliderField } from "@/components/ui/slider";
import { ToggleChip } from "@/components/ui/toggle";
import { SegmentedControl } from "@/components/ui/toggle-group";
import { IconTooltip } from "@/components/ui/tooltip";

/** Live swatches: reads each token from the current theme, so the hex shown is what the page is using. */
export function TokenSwatches({ groups }: { groups: { title: string; tokens: { name: string; note: string }[] }[] }) {
  const { theme } = useTheme();
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    const cs = getComputedStyle(document.documentElement);
    const next: Record<string, string> = {};
    for (const g of groups) for (const t of g.tokens) next[t.name] = cs.getPropertyValue(t.name).trim();
    // Reading computed styles is the external system here; the theme dependency re-reads after a switch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(next);
  }, [theme, groups]);

  return (
    <div className="flex flex-col gap-10">
      {groups.map((g) => (
        <div key={g.title}>
          <h3 className="type-h4">{g.title}</h3>
          <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {g.tokens.map((t) => (
              <li key={t.name} className="flex items-start gap-3">
                <span
                  aria-hidden
                  className="mt-0.5 size-10 shrink-0 rounded-sm border border-border"
                  style={{ background: `var(${t.name})` }}
                />
                <span className="min-w-0">
                  <span className="block type-small">{t.name}</span>
                  <span className="block type-caption text-muted-foreground">
                    <span className="tabular">{values[t.name] ?? "…"}</span>, {t.note}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function ControlsDemo() {
  const [step, setStep] = useState<"validate" | "holdout" | "break" | "verdict">("holdout");
  const [series, setSeries] = useState({ hold: true, strat: true, roll: false });
  const [share, setShare] = useState([60]);
  const [track, setTrack] = useState("open-hearts");

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h3 className="type-h4">Segmented control</h3>
        <p className="mt-1 type-small text-muted-foreground">ToggleGroup via SegmentedControl. Arrow keys move.</p>
        <div className="mt-4">
          <SegmentedControl
            aria-label="Step"
            value={step}
            onValueChange={setStep}
            options={[
              { value: "validate", label: "Validate" },
              { value: "holdout", label: "Holdout" },
              { value: "break", label: "Break" },
              { value: "verdict", label: "Verdict" },
            ]}
          />
        </div>
      </div>

      <div>
        <h3 className="type-h4">Toggle chips</h3>
        <div className="mt-4 flex flex-wrap gap-2">
          <ToggleChip
            color="var(--series-1)"
            pressed={series.hold}
            onPressedChange={(v) => setSeries((s) => ({ ...s, hold: v }))}
          >
            Buy and hold
          </ToggleChip>
          <ToggleChip
            color="var(--series-2)"
            pressed={series.strat}
            onPressedChange={(v) => setSeries((s) => ({ ...s, strat: v }))}
          >
            Strategy
          </ToggleChip>
          <ToggleChip
            color="var(--data-neutral)"
            pressed={series.roll}
            onPressedChange={(v) => setSeries((s) => ({ ...s, roll: v }))}
          >
            Rolling accuracy
          </ToggleChip>
        </div>
      </div>

      <div className="max-w-sm">
        <h3 className="type-h4">Slider</h3>
        <SliderField
          className="mt-4"
          label="Share in the strategy"
          valueText={`${share[0]}%`}
          value={share}
          onValueChange={setShare}
          min={0}
          max={100}
          step={5}
          minLabel="0%"
          maxLabel="100%"
        />
      </div>

      <div>
        <h3 className="type-h4">Select</h3>
        <div className="mt-4">
          <Select value={track} onValueChange={setTrack}>
            <SelectTrigger aria-label="Track" className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="open-hearts">Open Hearts</SelectItem>
              <SelectItem value="blinding-lights">Blinding Lights</SelectItem>
              <SelectItem value="out-of-time">Out of Time</SelectItem>
              <SelectItem value="save-your-tears" disabled>
                Save Your Tears (unavailable)
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

export function OverlaysDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <IconTooltip label="Reload">
        <Button variant="ghost" size="icon" aria-label="Reload">
          <ArrowClockwise aria-hidden />
        </Button>
      </IconTooltip>

      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">Open a dialog</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset the what-if</DialogTitle>
            <DialogDescription>
              The share, cost and change frequency go back to the study’s settings. Your zoom stays.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button>
                <ArrowCounterClockwise aria-hidden />
                Reset
              </Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="outline">Keep my settings</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline">Open a sheet</Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="site-container py-6">
          <SheetTitle className="type-h4">A bottom sheet</SheetTitle>
          <SheetDescription className="mt-2">
            The site uses one sheet, the mobile menu, from the top. This shows the surface and motion.
          </SheetDescription>
          <SheetClose asChild>
            <Button variant="outline" className="mt-6 w-fit">
              Close
            </Button>
          </SheetClose>
        </SheetContent>
      </Sheet>

      <Button variant="ghost" onClick={() => toast.success("Copied email address")}>
        Show a toast
      </Button>
    </div>
  );
}
