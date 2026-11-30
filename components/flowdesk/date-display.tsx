import { cn } from "cn"

import { DEFAULT_TZ, formatDate, formatDateTime, todayIn, type DateString } from "@/lib/dates"

// DateDisplay (mvp-plan U03, LB-01): "09 Nov 2026" in a <time> element, or
// "09 Nov 2026, 14:30" with `withTime`. A YYYY-MM-DD string is shown as that
// day; an instant is shown in `tz` (the workspace's time zone). `mono` is for
// dates in tables (DESIGN.md: mono for table dates).

export function DateDisplay({
  date,
  withTime = false,
  tz = DEFAULT_TZ,
  mono = false,
  className,
}: {
  date: DateString | Date
  withTime?: boolean
  tz?: string
  mono?: boolean
  className?: string
}) {
  const text =
    typeof date === "string" ? formatDate(date) : withTime ? formatDateTime(date, tz) : formatDate(date, tz)
  const dateTime =
    typeof date === "string" ? date : withTime ? date.toISOString() : todayIn(tz, date)

  return (
    <time dateTime={dateTime} className={cn("whitespace-nowrap", mono && "num", className)}>
      {text}
    </time>
  )
}
