import { cn } from "cn"

// FlowDesk skeleton (DESIGN.md 1.4, derived): surface-2 blocks in the shape of
// the content they stand in for (§4.3 "Loading"). The pulse stops under
// prefers-reduced-motion through the base layer in globals.css.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("animate-pulse rounded-input bg-surface-2", className)}
      {...props}
    />
  )
}

export { Skeleton }
