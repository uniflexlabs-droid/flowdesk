import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

// FlowDesk input (DESIGN.md 1.4): 10px radius, 1.5px line-strong border, white
// fill. Focus turns the border ink, with no glow. 16px text on small screens
// stops iOS from zooming into the field.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "w-full min-w-0 rounded-input border-[1.5px] border-line-strong bg-background px-3 py-2.75 text-base leading-5 text-ink transition-colors duration-300 ease-flow outline-none file:inline-flex file:border-0 file:bg-transparent file:text-sm file:font-semibold file:text-ink placeholder:text-dim focus:border-ink focus-visible:outline-none read-only:bg-surface-2 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted-foreground aria-invalid:border-bad-ink md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
