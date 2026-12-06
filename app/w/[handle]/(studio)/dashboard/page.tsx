import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"

import { Card } from "@/components/ui/card"
import { AuthNotice } from "@/app/auth/_components/auth-notice"
import { requireMember } from "@/lib/auth/guards"
import { createClient } from "@/lib/server"
import { setLastWorkspace } from "@/modules/identity/server"

import { PLACEHOLDER_MAIN, PlaceholderCard, PlaceholderHeader } from "../../_components/placeholder-card"

export const metadata: Metadata = { title: "Dashboard" }

// Placeholder studio landing (U08b) until U09 builds the shell and dashboard.
// The handle and session are per request, so they stream in behind <Suspense>.
export default function StudioDashboardPage({ params }: PageProps<"/w/[handle]/dashboard">) {
  return (
    <main className={PLACEHOLDER_MAIN}>
      <PlaceholderHeader eyebrow="Dashboard" heading="Welcome" />
      <Suspense fallback={<Card className="min-h-36 max-w-xl" aria-busy="true" />}>
        <Workspace params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <AuthNotice />
      </Suspense>
    </main>
  )
}

async function Workspace({ params }: Pick<PageProps<"/w/[handle]/dashboard">, "params">) {
  await connection()
  const { handle } = await params
  // Membership is read on every request (SI-BR-10); anyone else gets the 404.
  const { user, workspace } = await requireMember(handle)
  await setLastWorkspace(await createClient(), workspace.id)
  return <PlaceholderCard title={workspace.name} email={user.email} />
}
