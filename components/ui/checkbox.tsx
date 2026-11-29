"use client"

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"

// FlowDesk checkbox (DESIGN.md 1.4, prototype `.cb`): 18px, 5px radius,
// 1.5px line-strong border. Checked is an ink fill with a white tick and a
// small spring pop. The wide `after` area keeps the touch target generous.
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border-[1.5px] border-line-strong bg-background text-primary-foreground transition-[background-color,border-color,scale] duration-350 ease-spring after:absolute after:-inset-x-3 after:-inset-y-3 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-bad-ink data-checked:scale-[1.06] data-checked:border-ink data-checked:bg-ink",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none [&>svg]:size-2.75"
      >
        {/* Heavier stroke than other icons, as in the prototype tick, so it reads at 11px. */}
        <CheckIcon strokeWidth={3.2} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
