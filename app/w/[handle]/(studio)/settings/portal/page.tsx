import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { PageHeader } from "@/components/flowdesk/page-header"
import { createClient } from "@/lib/server"
import { PortalForm } from "@/modules/settings/components/portal-form"
import { loadSettings } from "@/modules/settings/server"

import { loadShell } from "../../_shell/load-shell"
import { SettingsSkeleton } from "../_lib/settings-skeleton"
import { updatePortalDefaultsAction } from "./actions"

export const metadata: Metadata = { title: "Client portal" }

type Props = PageProps<"/w/[handle]/settings/portal">

// Settings › Client portal (mvp-plan U12): what new clients' portals show.
// Owner and Admin only (ST-01); anyone else gets the 404 (U12-AC-03).
export default function PortalSettingsPage({ params }: Props) {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <PortalSettings params={params} />
    </Suspense>
  )
}

async function PortalSettings({ params }: Pick<Props, "params">) {
  await connection()
  const { handle } = await params
  const { user, workspace, membership, requestId } = await loadShell(handle)
  if (membership.role !== "owner" && membership.role !== "admin") notFound()

  const supabase = await createClient()
  const settings = await loadSettings({ supabase, userId: user.userId, workspaceId: workspace.id, requestId })
  if (!settings.ok) {
    if (settings.error.code === "NOT_FOUND" || settings.error.code === "FORBIDDEN") notFound()
    throw new Error(`Settings failed (request ${requestId})`)
  }
  const { portal } = settings.data

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Client portal"
        description="What new clients see in their portal. You can change it for each client."
      />
      <PortalForm
        key={JSON.stringify(portal)}
        defaults={portal}
        save={updatePortalDefaultsAction.bind(null, workspace.handle)}
      />
    </>
  )
}
