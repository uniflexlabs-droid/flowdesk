"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "cn"

// FlowDesk switch (DESIGN.md 1.4, prototype `.sw`): a 32 by 18 pill, off
// line-strong, on ink. The 14px white thumb moves with the spring easing.
// The wide `after` area keeps the touch target generous.
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer group/switch relative inline-flex h-4.5 w-8 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-300 ease-flow after:absolute after:-inset-x-3 after:-inset-y-2 data-checked:bg-ink data-unchecked:bg-line-strong data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:ring-[1.5px] aria-invalid:ring-bad-ink",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-3.5 translate-x-0.5 rounded-full bg-background shadow-thumb transition-transform duration-400 ease-spring data-checked:translate-x-4"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
