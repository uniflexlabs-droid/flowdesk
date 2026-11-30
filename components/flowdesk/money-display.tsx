import { cn } from "cn"

import { formatINR, type Paise } from "@/lib/money"

// MoneyDisplay (mvp-plan U03, LB-01): an amount in paise shown as ₹1,23,456.50
// in Geist Mono with tabular figures. Formatting is lib/money's job; this only
// picks the tone. `bad` is for overdue amounts, `muted` for secondary figures.

const tones = {
  default: "text-ink",
  muted: "text-muted-foreground",
  bad: "text-bad-ink",
} as const

export type MoneyTone = keyof typeof tones

export function MoneyDisplay({
  paise,
  tone = "default",
  signed = false,
  className,
}: {
  paise: Paise
  tone?: MoneyTone
  /** Show + on positive amounts too, for ledger rows. */
  signed?: boolean
  className?: string
}) {
  return (
    <span data-slot="money" className={cn("num whitespace-nowrap", tones[tone], className)}>
      {formatINR(paise, { signed })}
    </span>
  )
}
