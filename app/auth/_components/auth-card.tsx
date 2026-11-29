import { cn } from "cn"

/** Right-hand card on auth screens: title (the page h1), sub line, then content. */
export function AuthCard({
  title,
  description,
  icon,
  children,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  /** Optional tinted icon tile shown above the title (check-email, error). */
  icon?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("grid w-full max-w-[400px] gap-5.5", className)}>
      <header className="grid gap-1">
        {icon ? <div className="mb-4">{icon}</div> : null}
        <h1 className="text-[32px] leading-9 font-bold tracking-[-0.045em] text-balance text-ink sm:text-4xl sm:leading-10">
          {title}
        </h1>
        {description ? (
          <p className="text-[15px] leading-[22px] text-pretty text-muted-foreground">{description}</p>
        ) : null}
      </header>
      {children}
    </div>
  )
}

/** 48px tinted square holding an icon, e.g. the mail icon on check-email. */
export function AuthIconTile({
  tone = "bg-lilac",
  children,
}: {
  tone?: "bg-lilac" | "bg-sky" | "bg-lime" | "bg-amber" | "bg-coral"
  children: React.ReactNode
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-12 place-items-center rounded-tile text-ink [&_svg]:size-6", tone)}
    >
      {children}
    </span>
  )
}
