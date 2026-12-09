"use client"

import * as React from "react"
import { Slider as SliderPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Slider: 4px sunken track with a 1px border-strong outline, green range, 18px raised thumb with a
 * 2px green border. The focus ring sits on the thumb. Always give it an accessible name (aria-label or
 * aria-labelledby) and, for formatted values, aria-valuetext, or use <SliderField>. aria-label, aria-labelledby,
 * aria-describedby and aria-valuetext are moved to the focusable thumb.
 */
function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const values = React.useMemo(
    () => (Array.isArray(value) ? value : Array.isArray(defaultValue) ? defaultValue : [min]),
    [value, defaultValue, min]
  )
  const thumbLabel = props["aria-label"]
  const thumbLabelledBy = props["aria-labelledby"]
  const thumbValueText = props["aria-valuetext"]
  const thumbDescribedBy = props["aria-describedby"]

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      className={cn(
        "relative flex h-6 w-full touch-none items-center select-none data-disabled:opacity-45",
        className
      )}
      {...props}
      aria-label={undefined}
      aria-labelledby={undefined}
      aria-valuetext={undefined}
      aria-describedby={undefined}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="relative h-1 w-full grow overflow-hidden rounded-full bg-sunken outline-1 -outline-offset-1 outline-strong outline-solid"
      >
        <SliderPrimitive.Range data-slot="slider-range" className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      {values.map((_, i) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={i}
          aria-label={thumbLabel}
          aria-labelledby={thumbLabelledBy}
          aria-valuetext={thumbValueText}
          aria-describedby={thumbDescribedBy}
          className="relative block size-[18px] shrink-0 cursor-grab rounded-full border-2 border-primary bg-raised transition-colors duration-120 after:absolute after:-inset-3 active:cursor-grabbing data-disabled:cursor-not-allowed"
        />
      ))}
    </SliderPrimitive.Root>
  )
}

/**
 * Labelled slider row: label left, formatted value right (small, tabular), slider, end labels (caption, subtle).
 * `<SliderField label="Share in the strategy" valueText="60%" value={[60]} onValueChange={…}
 *    minLabel="0%" maxLabel="100%" />`
 */
function SliderField({
  label,
  valueText,
  minLabel,
  maxLabel,
  className,
  ...props
}: Omit<React.ComponentProps<typeof SliderPrimitive.Root>, "aria-label"> & {
  label: string
  valueText: string
  minLabel?: React.ReactNode
  maxLabel?: React.ReactNode
}) {
  const id = React.useId()
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-4 type-small">
        <span id={id}>{label}</span>
        <span className="tabular text-foreground" aria-hidden>
          {valueText}
        </span>
      </div>
      <Slider aria-labelledby={id} aria-valuetext={valueText} {...props} />
      {(minLabel || maxLabel) && (
        <div className="flex justify-between type-caption text-subtle tabular" aria-hidden>
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  )
}

export { Slider, SliderField }
