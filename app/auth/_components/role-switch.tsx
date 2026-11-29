"use client"

import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"
import { BriefcaseIcon, GlobeIcon } from "lucide-react"
import { cn } from "cn"

// Two-option segmented control in the FlowDesk pill style (DESIGN.md 1.4 Tabs,
// prototype .seg). Built on a radio group because it is a choice, not a set of
// tab panels: arrow keys move between options and screen readers say "radio".

type Option<T extends string> = { value: T; label: string; icon?: React.ReactNode }

export function SegmentedChoice<T extends string>({
  value,
  onChange,
  options,
  label,
  disabled,
  className,
}: {
  value: T
  onChange: (value: T) => void
  options: readonly [Option<T>, Option<T>]
  /** Accessible name for the group. */
  label: string
  disabled?: boolean
  className?: string
}) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      disabled={disabled}
      className={cn(
        "grid grid-cols-2 rounded-full border border-line bg-surface-2 p-1",
        className
      )}
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-1.5 py-2.5 text-sm leading-5 font-semibold text-muted-foreground transition-colors duration-350 ease-flow select-none hover:text-ink data-checked:bg-ink data-checked:text-primary-foreground data-disabled:cursor-not-allowed pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0"
        >
          {option.icon}
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  )
}

export type SignInRole = "workspace" | "client"

/** Login page role switch. It only changes copy and emphasis, never access. */
export function RoleSwitch({
  value,
  onChange,
}: {
  value: SignInRole
  onChange: (value: SignInRole) => void
}) {
  return (
    <SegmentedChoice
      label="Sign in as"
      value={value}
      onChange={onChange}
      options={[
        { value: "workspace", label: "Workspace", icon: <BriefcaseIcon strokeWidth={1.8} /> },
        { value: "client", label: "Client", icon: <GlobeIcon strokeWidth={1.8} /> },
      ]}
    />
  )
}
