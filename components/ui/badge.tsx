import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// FlowDesk badge (DESIGN.md 1.4, 1.5; prototype `.pill`): a pill, 12px/16px,
// weight 600, ink text on a status colour. Colour never carries meaning alone:
// every badge shows its label (DS-02). StatusPill (U02b) maps record states to tones.
const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full px-2.5 py-0.75 text-xs leading-4 font-semibold whitespace-nowrap text-ink [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "bg-surface-2 text-muted-foreground shadow-[inset_0_0_0_1px_var(--line-strong)]",
        info: "bg-sky",
        good: "bg-lime",
        warn: "bg-amber",
        bad: "bg-coral",
        accent: "bg-lilac",
        ink: "bg-ink text-primary-foreground",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  }
)

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>

function Badge({
  className,
  tone = "neutral",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">({ className: cn(badgeVariants({ tone }), className) }, props),
    render,
    state: { slot: "badge", tone },
  })
}

export { Badge, badgeVariants }
