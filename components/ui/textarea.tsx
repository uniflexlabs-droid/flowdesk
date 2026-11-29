import * as React from "react"
import { cn } from "cn"

// FlowDesk textarea: the Input look (DESIGN.md 1.4) on several lines. Grows with
// its content from a three-line minimum.
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full rounded-input border-[1.5px] border-line-strong bg-background px-3 py-2.75 text-base leading-5 text-ink transition-colors duration-300 ease-flow outline-none placeholder:text-dim focus:border-ink focus-visible:outline-none read-only:bg-surface-2 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted-foreground aria-invalid:border-bad-ink md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
