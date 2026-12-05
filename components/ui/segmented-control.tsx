"use client"

import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"
import { cn } from "cn"

// FlowDesk segmented control (DESIGN.md 1.4 Tabs, prototype `.seg`): a surface-2
// pill track; the chosen option is an ink pill with white text. Built on a radio
// group because it is a choice, not a set of tab panels: arrow keys move between
// options and screen readers say "radio". For switching panels, use Tabs.

export type SegmentedOption<T extends string> = { value: T; label: string; icon?: React.ReactNode }

type Options<T extends string> =
  | readonly [SegmentedOption<T>, SegmentedOption<T>]
  | readonly [SegmentedOption<T>, SegmentedOption<T>, SegmentedOption<T>]
  | readonly [SegmentedOption<T>, SegmentedOption<T>, SegmentedOption<T>, SegmentedOption<T>]
  | readonly [SegmentedOption<T>, SegmentedOption<T>, SegmentedOption<T>, SegmentedOption<T>, SegmentedOption<T>]

const columns = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" } as const

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  disabled,
  invalid,
  describedBy,
  className,
}: {
  /** null: nothing chosen yet (a required choice with no default). */
  value: T | null
  onChange: (value: T) => void
  /** Two to five options. */
  options: Options<T>
  /** Accessible name for the group. */
  label: string
  disabled?: boolean
  /** Marks the group invalid for assistive tech; pair with `describedBy`. */
  invalid?: boolean
  /** ID of the hint or error under the group. */
  describedBy?: string
  className?: string
}) {
  return (
    <RadioGroup
      data-slot="segmented-control"
      aria-label={label}
      aria-invalid={invalid ? true : undefined}
      aria-describedby={describedBy}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      disabled={disabled}
      className={cn(
        "grid rounded-full border border-line bg-surface-2 p-1 data-disabled:opacity-50",
        columns[options.length],
        className
      )}
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-1.5 py-2.5 text-sm leading-5 font-semibold text-muted-foreground transition-colors duration-350 ease-flow select-none hover:not-data-checked:text-ink data-checked:bg-ink data-checked:text-primary-foreground data-disabled:cursor-not-allowed pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0"
        >
          {option.icon}
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}
