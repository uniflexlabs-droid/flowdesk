import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// FlowDesk inline banner. Tones reuse the badge palette at low strength with ink
// text (DESIGN.md 2: text on colour is always ink). Icons take the matching ink
// where one exists. `role="alert"` is the default; pass `role="status"` for
// messages that should not interrupt a screen reader.
const alertVariants = cva(
  "group/alert relative grid w-full gap-0.5 rounded-row border px-3.5 py-3 text-left text-sm leading-5 text-ink has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pr-24 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2.5 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg:not([class*='size-'])]:size-4",
  {
    variants: {
      tone: {
        neutral: "border-line bg-surface-2 *:[svg]:text-muted-foreground",
        error: "border-coral/60 bg-coral/20 *:[svg]:text-bad-ink",
        success: "border-lime bg-lime/35 *:[svg]:text-good-ink",
        info: "border-sky bg-sky/30 *:[svg]:text-ink",
        warning: "border-amber bg-amber/30 *:[svg]:text-ink",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  }
)

function Alert({
  className,
  tone,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      data-tone={tone ?? "neutral"}
      role="alert"
      className={cn(alertVariants({ tone }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "font-semibold group-has-[>svg]/alert:col-start-2 [&_a]:font-semibold [&_a]:text-violet [&_a]:underline-offset-4 [&_a]:hover:underline",
        className
      )}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "text-sm text-pretty text-body group-has-[>svg]/alert:col-start-2 [&_a]:font-semibold [&_a]:text-violet [&_a]:underline-offset-4 [&_a]:hover:underline [&_p:not(:last-child)]:mb-2",
        className
      )}
      {...props}
    />
  )
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-action"
      className={cn("absolute top-2.5 right-2.5", className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, AlertAction, alertVariants }
