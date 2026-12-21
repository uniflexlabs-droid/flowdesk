import { cn } from "cn"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

// One Settings section (prototype `.setc`): a card with a header band (title
// and a muted line), the fields, and an optional footer row above a line
// (`.setf`) for the Save button.

export function SectionCard({
  id,
  title,
  description,
  footer,
  className,
  children,
}: {
  /** Anchor for links into the section, e.g. #switch-to-business. */
  id?: string
  title: string
  description?: React.ReactNode
  footer?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <Card id={id} className={cn("scroll-mt-24", className)}>
      <CardHeader className="border-b">
        <CardTitle id={id ? `${id}-title` : undefined} role="heading" aria-level={2}>
          {title}
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="grid gap-5">
        {children}
        {footer ? (
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">{footer}</div>
        ) : null}
      </CardContent>
    </Card>
  )
}
