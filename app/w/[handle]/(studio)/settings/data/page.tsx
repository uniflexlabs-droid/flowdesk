import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { PageHeader } from "@/components/flowdesk/page-header"
import { DataExportCard } from "@/modules/settings/components/data-export-card"
import { DeleteWorkspaceCard } from "@/modules/settings/components/delete-workspace-card"

import { loadShell } from "../../_shell/load-shell"
import { SettingsSkeleton } from "../_lib/settings-skeleton"
import { deleteWorkspaceAction } from "./actions"

export const metadata: Metadata = { title: "Data and privacy" }

type Props = PageProps<"/w/[handle]/settings/data">

// Settings › Data and privacy (mvp-plan U12 Danger zone, U12d): export (U44)
// and deleting the workspace. Owner only; anyone else gets the 404 (U12-AC-03).
export default function DataSettingsPage({ params }: Props) {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <DataSettings params={params} />
    </Suspense>
  )
}

async function DataSettings({ params }: Pick<Props, "params">) {
  await connection()
  const { handle } = await params
  const { workspace, membership } = await loadShell(handle)
  if (membership.role !== "owner") notFound()

  return (
    <>
      <PageHeader eyebrow="Settings" title="Data and privacy" description="Export and delete your workspace’s data." />
      <DataExportCard />
      <DeleteWorkspaceCard
        workspaceName={workspace.name}
        deleteWorkspace={deleteWorkspaceAction.bind(null, workspace.handle)}
      />
    </>
  )
}
