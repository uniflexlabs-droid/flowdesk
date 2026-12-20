import { Card, CardContent } from "@/components/ui/card"
import { DateDisplay } from "@/components/flowdesk/date-display"
import { StatusPill, defineStatusMap } from "@/components/flowdesk/status-pill"

import type { WorkspacePlan } from "../data/subscriptions"
import { daysLeftText } from "../domain/usage"
import { BETA_UPGRADE_TEXT } from "./upgrade-prompt"

// Settings › Plan, top card (U10): the plan, its state, trial days left or the
// renewal date, and how to upgrade during beta. No prices or plan picker (U46).

export const PLAN_STATUS = defineStatusMap({
  trialing: { tone: "accent", label: "Trial" },
  active: { tone: "good", label: "Active" },
  past_due: { tone: "bad", label: "Payment due" },
  free: { tone: "neutral", label: "Free" },
})

export function PlanSummary({ plan, trialDays }: { plan: WorkspacePlan; trialDays: number | null }) {
  // On the free status the pill would only repeat the plan's name.
  const showPill = plan.status !== "free" // plan-name-ok: subscription status
  return (
    <Card data-testid="plan-summary" role="region" aria-labelledby="plan-name">
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid gap-1.5">
          <p className="text-[11px] leading-4 font-semibold tracking-[.04em] text-muted-foreground uppercase">Current plan</p>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="plan-name" className="text-2xl leading-8 font-semibold text-ink">
              {plan.planName}
            </h2>
            {showPill ? <StatusPill state={plan.status} map={PLAN_STATUS} /> : null}
          </div>
          {plan.status === "trialing" && plan.trialEndsAt ? (
            <p className="text-sm leading-5 text-body" data-testid="trial-left">
              {daysLeftText(trialDays ?? 0)} · ends <DateDisplay date={new Date(plan.trialEndsAt)} />
            </p>
          ) : null}
          {plan.status === "active" && plan.currentPeriodEnd ? (
            <p className="text-sm leading-5 text-body">
              Renews <DateDisplay date={new Date(plan.currentPeriodEnd)} />
            </p>
          ) : null}
        </div>
        <p className="text-sm leading-5 text-muted-foreground sm:max-w-60 sm:text-right">{BETA_UPGRADE_TEXT}</p>
      </CardContent>
    </Card>
  )
}
