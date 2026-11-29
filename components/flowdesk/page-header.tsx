import { cn } from "cn"

// Page header (DESIGN.md 2 and 4): eyebrow with a 10px colour square, a 40/44
// bold h1, an optional muted sub line up to 62 characters wide, and actions on
// the right that wrap under the title on small screens. One per page.

const eyebrowTones = {
  lilac: "bg-lilac",
  violet: "bg-violet",
  orchid: "bg-orchid",
  lime: "bg-lime",
  sky: "bg-sky",
  amber: "bg-amber",
  coral: "bg-coral",
} as const

export type EyebrowTone = keyof typeof eyebrowTones

export function PageHeader({
  title,
  eyebrow,
  eyebrowTone = "lilac",
  description,
  actions,
  className,
}: {
  title: React.ReactNode
  eyebrow?: string
  eyebrowTone?: EyebrowTone
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <header
      data-slot="page-header"
      className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}
    >
      <div className="flex max-w-full min-w-0 flex-col gap-3">
        {eyebrow ? (
          <p className="flex items-center gap-2 text-xs leading-4 font-semibold tracking-[.04em] text-muted-foreground uppercase">
            <span aria-hidden="true" className={cn("size-2.5 rounded-sm", eyebrowTones[eyebrowTone])} />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[32px] leading-10 font-bold tracking-[-0.045em] text-balance text-ink sm:text-[40px] sm:leading-11">
          {title}
        </h1>
        {description ? (
          <p className="max-w-[62ch] text-base leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}
