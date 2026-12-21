import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { connection } from "next/server"

import { settingsLandingSlug } from "@/modules/settings"

import { loadShell } from "../_shell/load-shell"

// /settings: the Owner and Admins land on Workspace. Members have no Settings
// page of their own until U12d adds Account, so they get the 404 (U12-AC-03).

export default function SettingsIndexPage({ params }: PageProps<"/w/[handle]/settings">) {
  return (
    <Suspense>
      <Landing params={params} />
    </Suspense>
  )
}

async function Landing({ params }: Pick<PageProps<"/w/[handle]/settings">, "params">): Promise<never> {
  await connection()
  const { handle } = await params
  const { workspace, membership } = await loadShell(handle)
  const slug = settingsLandingSlug(membership.role)
  if (!slug) notFound()
  redirect(`/w/${encodeURIComponent(workspace.handle)}/settings/${slug}`)
}
