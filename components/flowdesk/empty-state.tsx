"use client"

import { cn } from "cn"

import { Button } from "@/components/ui/button"

// Empty state (DESIGN.md 4, mvp-plan §4.3): dashed 1.5px line-strong border,
// row radius, centred muted text.
// - first-run: what this page is for in one sentence, and one primary action.
// - filtered: "Nothing matches these filters" and a Clear filters button.

type FirstRunProps = {
  variant?: "first-run"
  title: string
  /** One sentence: what will appear here and how to add the first one. */
  description: string
  /** The one primary action, usually a Button or a Link styled as one. */
  action?: React.ReactNode
  className?: string
}

type FilteredProps = {
  variant: "filtered"
  onClear: () => void
  className?: string
}

export function EmptyState(props: FirstRunProps | FilteredProps) {
  const box = cn(
    "flex flex-col items-center justify-center gap-3 rounded-row border-[1.5px] border-dashed border-line-strong px-6 py-10 text-center",
    props.className
  )

  if (props.variant === "filtered") {
    return (
      <div data-slot="empty-state" data-variant="filtered" className={box}>
        <p className="text-sm leading-5 font-semibold text-ink">Nothing matches these filters</p>
        <Button variant="outline" size="sm" onClick={props.onClear}>
          Clear filters
        </Button>
      </div>
    )
  }

  return (
    <div data-slot="empty-state" data-variant="first-run" className={box}>
      <p className="text-base leading-6 font-semibold text-ink">{props.title}</p>
      <p className="max-w-[48ch] text-sm leading-5 text-muted-foreground">{props.description}</p>
      {props.action ? <div className="pt-1">{props.action}</div> : null}
    </div>
  )
}
