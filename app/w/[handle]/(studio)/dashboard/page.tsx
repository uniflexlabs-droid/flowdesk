import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"

import { EmptyState } from "@/components/flowdesk/empty-state"
import { PageHeader } from "@/components/flowdesk/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { AuthNotice } from "@/app/auth/_components/auth-notice"
import { DEFAULT_TZ } from "@/lib/dates"
import { createClient } from "@/lib/server"
import { greeting, showSetupChecklist } from "@/modules/identity"
import { SetupChecklist } from "@/modules/identity/components/setup-checklist"
import { loadSetupChecklist } from "@/modules/identity/server"

import { loadShell } from "../_shell/load-shell"

export const metadata: Metadata = { title: "Dashboard" }

// The studio dashboard (U09b): a greeting, then the setup checklist until it is
// complete, otherwise the first-run state. U39 adds the metrics.
export default function StudioDashboardPage({ params }: PageProps<"/w/[handle]/dashboard">) {
  return (
    <>
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <AuthNotice />
      </Suspense>
    </>
  )
}

// loadShell checks the membership on every request (SI-BR-10; the layout
// doesn't re-render on client navigation); anyone else gets the 404.
async function Dashboard({ params }: Pick<PageProps<"/w/[handle]/dashboard">, "params">) {
  await connection()
  const { handle } = await params
  const { workspace, membership, menu, requestId } = await loadShell(handle)
  const supabase = await createClient()
  const checklist = await loadSetupChecklist({
    supabase,
    workspaceId: workspace.id,
    role: membership.role,
    kind: workspace.kind,
    requestId,
  })
  if (!checklist.ok) throw new Error(`Setup checklist failed (request ${requestId})`)

  // Workspaces have no time zone setting until U12 (U09b decision 2).
  const hello = greeting({ fullName: menu.fullName, now: new Date(), tz: DEFAULT_TZ })

  return (
    <>
      <PageHeader eyebrow="Overview" title={hello.title} description={hello.dateLine} />
      {showSetupChecklist(checklist.data) ? (
        <SetupChecklist handle={workspace.handle} checklist={checklist.data} />
      ) : (
        <EmptyState
          title="Your studio at a glance"
          description="Money, work and what needs you will show here as you add clients, projects and invoices."
        />
      )}
    </>
  )
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-6" data-testid="dashboard-skeleton">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-6 w-48" />
      </div>
      <Skeleton className="h-48 w-full rounded-card" />
    </div>
  )
}
