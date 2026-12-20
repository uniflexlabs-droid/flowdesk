import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { EmptyState } from "@/components/flowdesk/empty-state"
import { PageHeader } from "@/components/flowdesk/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { trialDaysLeft } from "@/modules/entitlements"
import { PlanSummary } from "@/modules/entitlements/components/plan-summary"
import { UsageMeters } from "@/modules/entitlements/components/usage-meters"

import { loadPlan } from "../../_shell/load-plan"

export const metadata: Metadata = { title: "Plan" }

// Settings › Plan (U10): the current plan, trial days left and usage, for the
// Owner and Admins. U12 puts it in the Settings navigation; U46 adds prices,
// plan changes and billing history.
export default function PlanPage({ params }: PageProps<"/w/[handle]/settings/plan">) {
  return (
    <Suspense fallback={<PlanSkeleton />}>
      <Plan params={params} />
    </Suspense>
  )
}

// loadPlan runs loadShell, which checks the membership on every request
// (SI-BR-10). Members and clients get the same 404 as a page that doesn't exist.
async function Plan({ params }: Pick<PageProps<"/w/[handle]/settings/plan">, "params">) {
  await connection()
  const { handle } = await params
  const { plan, entitlements, isManager } = await loadPlan(handle)
  if (!isManager) notFound()

  return (
    <>
      <PageHeader eyebrow="Settings" title="Plan" description="Your plan, trial and what you're using." />
      {plan ? (
        <PlanSummary
          plan={plan}
          trialDays={plan.trialEndsAt ? trialDaysLeft(plan.trialEndsAt, new Date()) : null}
        />
      ) : (
        <EmptyState title="No plan yet" description="Contact us during beta and we'll set one up." />
      )}
      <UsageMeters entitlements={entitlements} />
    </>
  )
}

function PlanSkeleton() {
  return (
    <div className="grid gap-6" data-testid="plan-skeleton">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-40" />
      </div>
      <Skeleton className="h-32 w-full rounded-card" />
      <Skeleton className="h-56 w-full rounded-card" />
    </div>
  )
}
