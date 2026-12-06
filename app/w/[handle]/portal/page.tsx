import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"

import { Card } from "@/components/ui/card"
import { AuthNotice } from "@/app/auth/_components/auth-notice"
import { requireClient } from "@/lib/auth/guards"
import { createClient } from "@/lib/server"
import { setLastWorkspace } from "@/modules/identity/server"

import { PLACEHOLDER_MAIN, PlaceholderCard, PlaceholderHeader } from "../_components/placeholder-card"

export const metadata: Metadata = { title: "My project" }

// Placeholder client landing (U08b) until U14 builds the portal layout and home.
export default function PortalPage({ params }: PageProps<"/w/[handle]/portal">) {
  return (
    <main className={PLACEHOLDER_MAIN}>
      <PlaceholderHeader eyebrow="Client portal" heading="My project" />
      <Suspense fallback={<Card className="min-h-36 max-w-xl" aria-busy="true" />}>
        <Portal params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <AuthNotice />
      </Suspense>
    </main>
  )
}

async function Portal({ params }: Pick<PageProps<"/w/[handle]/portal">, "params">) {
  await connection()
  const { handle } = await params
  const { user, workspace } = await requireClient(handle)
  await setLastWorkspace(await createClient(), workspace.id)
  return <PlaceholderCard title={workspace.name} email={user.email} />
}
