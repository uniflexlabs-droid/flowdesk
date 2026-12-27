"use client"

import { useId } from "react"

import { Switch } from "@/components/ui/switch"

// One on/off setting: the switch, a label, and an optional muted line under
// it. The whole row is the label, so clicking the text toggles it.

export function SettingSwitch({
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
}: {
  label: string
  description?: React.ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <label className="flex cursor-pointer items-start gap-3 has-[[data-disabled]]:cursor-not-allowed">
      <Switch
        className="mt-0.5"
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value)}
        disabled={disabled}
        // Base UI's switch is a span beside a hidden input; the label names the
        // input, so the span needs its own name.
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
      />
      <span className="grid gap-0.5">
        <span id={`${id}-label`} className="text-sm leading-5 font-semibold text-ink">
          {label}
        </span>
        {description ? (
          <span id={`${id}-description`} className="text-sm leading-5 text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
    </label>
  )
}
