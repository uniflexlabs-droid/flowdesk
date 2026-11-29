"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { cn } from "cn"

// FlowDesk radio (DESIGN.md 1.4, matched to Checkbox): 18px circle, 1.5px
// line-strong border; checked is an ink fill with a white dot. From the shadcn
// base-nova registry, restyled. Arrow keys move the choice (Base UI).

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
  return (
    <RadioGroupPrimitive data-slot="radio-group" className={cn("grid w-full gap-3", className)} {...props} />
  )
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      className={cn(
        "group/radio-group-item peer relative flex aspect-square size-4.5 shrink-0 cursor-pointer rounded-full border-[1.5px] border-line-strong bg-background transition-[background-color,border-color,scale] duration-350 ease-spring after:absolute after:-inset-x-3 after:-inset-y-2 data-checked:scale-[1.06] data-checked:border-ink data-checked:bg-ink data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-bad-ink",
        className
      )}
      {...props}
    >
      <RadioPrimitive.Indicator data-slot="radio-group-indicator" className="flex size-full items-center justify-center">
        <span className="size-1.5 rounded-full bg-primary-foreground" />
      </RadioPrimitive.Indicator>
    </RadioPrimitive.Root>
  )
}

export { RadioGroup, RadioGroupItem }
