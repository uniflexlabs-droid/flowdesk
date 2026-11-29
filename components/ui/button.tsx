import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { LoaderCircleIcon } from "lucide-react"

// FlowDesk button (DESIGN.md 1.4). Pill shape, weight 600, 1.5px border so every
// variant keeps the same box size. Keyboard focus uses the global violet outline.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent font-semibold whitespace-nowrap transition-[translate,scale,background-color,border-color,color,opacity] duration-500 ease-flow select-none active:not-aria-[haspopup]:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground hover:-translate-y-0.5 hover:border-body hover:bg-body",
        outline:
          "border-ink bg-transparent text-ink hover:bg-ink hover:text-primary-foreground aria-expanded:bg-ink aria-expanded:text-primary-foreground",
        secondary:
          "bg-surface-2 text-ink hover:bg-mist aria-expanded:bg-mist",
        ghost:
          "bg-transparent text-ink hover:bg-surface-2 aria-expanded:bg-surface-2",
        destructive:
          "border-bad-ink bg-bad-ink text-primary-foreground hover:-translate-y-0.5",
        link: "border-0 bg-transparent text-violet underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default: "px-4.5 py-2 text-sm leading-5",
        xs: "gap-1 px-2.5 py-0.5 text-xs leading-4 [&_svg:not([class*='size-'])]:size-3",
        sm: "gap-1.5 px-3 py-[5px] text-[13px] leading-[18px] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "min-h-11.5 px-5.5 py-2.5 text-[15px] leading-5",
        icon: "size-9",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-11",
      },
    },
    compoundVariants: [
      // Links sit inline with text: no pill padding or minimum height.
      { variant: "link", className: "min-h-0 rounded-none px-0 py-0 text-[13px] leading-5" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

// `loading` (§4.3 "Saving"): shows a spinner before the label, sets aria-busy
// and blocks clicks so a form can't be sent twice. The button stays focusable,
// so keyboard focus isn't lost while it works.
function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants> & { loading?: boolean }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      focusableWhenDisabled={loading}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {loading ? <LoaderCircleIcon strokeWidth={1.8} aria-hidden="true" className="animate-spin" /> : null}
      {children}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
