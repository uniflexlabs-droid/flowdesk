"use client"

import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { toEntitlements } from "@/modules/entitlements"
import { LimitBanner } from "@/modules/entitlements/components/limit-banner"
import { PlanCard } from "@/modules/entitlements/components/plan-card"
import { ReadOnlyBanner } from "@/modules/entitlements/components/read-only-banner"
import { UpgradePrompt } from "@/modules/entitlements/components/upgrade-prompt"
import { UsageMeters } from "@/modules/entitlements/components/usage-meters"

// U10 plan and limit pieces in each state. Dev only; SAMPLE data, not a plan.

const GB = 1024 ** 3

const sample = toEntitlements([
  { key: "seats.included", kind: "limit", unit: "count", enabled: true, limit_value: 5, used: 4 },
  { key: "clients.active_limit", kind: "limit", unit: "count", enabled: true, limit_value: 2, used: 2 },
  { key: "storage.gb", kind: "limit", unit: "gb", enabled: true, limit_value: 10, used: 1.6 * GB },
  { key: "custom_fields.limit", kind: "limit", unit: "count", enabled: true, limit_value: null, used: 3 },
])

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex flex-col gap-4 rounded-card border border-line p-5">
      <h2 id={`${id}-title`} className="text-lg leading-6 font-bold tracking-[-0.03em] text-ink">
        {title}
      </h2>
      {children}
    </section>
  )
}

export function PlanLimits() {
  return (
    <Section id="plan-limits" title="Plans and limits">
      <div className="grid gap-4 sm:grid-cols-2">
        <Progress value={40} tone="ink">
          <ProgressLabel>Ink</ProgressLabel>
          <ProgressValue />
        </Progress>
        <Progress value={40} tone="violet">
          <ProgressLabel>Violet (main meter)</ProgressLabel>
          <ProgressValue />
        </Progress>
        <Progress value={85} tone="warning">
          <ProgressLabel>Warning at 80%</ProgressLabel>
          <ProgressValue />
        </Progress>
        <Progress value={100} tone="full">
          <ProgressLabel>Full at 100%</ProgressLabel>
          <ProgressValue />
        </Progress>
      </div>
      <LimitBanner entitlements={sample} limit="seats.included" planHref="#plan-limits" />
      <LimitBanner entitlements={sample} limit="clients.active_limit" planHref="#plan-limits" />
      <ReadOnlyBanner />
      <div className="grid gap-4 sm:grid-cols-[1fr_15.5rem]">
        <UpgradePrompt
          title="Approvals"
          description="Review work before your clients see it. Each delivery waits for your sign-off."
        />
        <PlanCard planName="Studio" detail="Trial · 9 days left" href="#plan-limits" />
      </div>
      <UsageMeters entitlements={sample} />
    </Section>
  )
}
