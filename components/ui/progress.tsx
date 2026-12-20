"use client"

import { Progress as ProgressPrimitive } from "@base-ui/react/progress"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// FlowDesk progress meter (DESIGN.md 2, Progress): a 6px surface-2 track with
// an inset line ring; the fill is ink, violet for the main meter, amber for a
// limit nearly used and coral for one fully used. Width eases over 1.2s.
const indicatorVariants = cva("block h-full rounded-full transition-[width] duration-1200 ease-flow", {
  variants: {
    tone: {
      ink: "bg-ink",
      violet: "bg-violet",
      warning: "bg-amber",
      full: "bg-coral",
    },
  },
  defaultVariants: { tone: "ink" },
})

type ProgressProps = ProgressPrimitive.Root.Props & VariantProps<typeof indicatorVariants>

function Progress({ className, children, value, tone, ...props }: ProgressProps) {
  return (
    <ProgressPrimitive.Root
      value={value}
      data-slot="progress"
      className={cn("grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2", className)}
      {...props}
    >
      {children}
      <ProgressTrack>
        <ProgressIndicator tone={tone} />
      </ProgressTrack>
    </ProgressPrimitive.Root>
  )
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
  return (
    <ProgressPrimitive.Track
      data-slot="progress-track"
      className={cn(
        "relative col-span-full h-1.5 w-full overflow-hidden rounded-full bg-surface-2 inset-ring inset-ring-line",
        className
      )}
      {...props}
    />
  )
}

function ProgressIndicator({
  className,
  tone,
  ...props
}: ProgressPrimitive.Indicator.Props & VariantProps<typeof indicatorVariants>) {
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      className={cn(indicatorVariants({ tone }), className)}
      {...props}
    />
  )
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
  return (
    <ProgressPrimitive.Label
      data-slot="progress-label"
      className={cn("text-sm leading-5 font-semibold text-ink", className)}
      {...props}
    />
  )
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
  return (
    <ProgressPrimitive.Value
      data-slot="progress-value"
      className={cn("num text-right text-xs leading-4 text-muted-foreground", className)}
      {...props}
    />
  )
}

export { Progress, ProgressTrack, ProgressIndicator, ProgressLabel, ProgressValue }
