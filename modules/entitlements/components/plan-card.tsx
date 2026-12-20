import Link from "next/link"
import { ArrowRight } from "lucide-react"

// The sidebar's plan card (DESIGN.md 3, item 5), Owner and Admin only: plan,
// a short line (trial days left or seats), and a link to Settings › Plan.
// The route works out the line on the server, so it never shifts on hydration.

export function PlanCard({ planName, detail, href }: { planName: string; detail: string; href: string }) {
  return (
    <div data-testid="plan-card" className="grid content-start gap-1 rounded-tile bg-surface-2 px-3.5 py-3">
      <p className="text-[11px] leading-4 font-semibold tracking-[.04em] text-muted-foreground uppercase">Your plan</p>
      <p className="text-sm leading-5 font-semibold text-ink">{planName}</p>
      <p className="text-xs leading-4 text-muted-foreground">{detail}</p>
      <Link
        href={href}
        className="mt-1 flex items-center gap-1 text-sm leading-5 font-semibold text-violet hover:underline"
      >
        See plan
        <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
      </Link>
    </div>
  )
}
