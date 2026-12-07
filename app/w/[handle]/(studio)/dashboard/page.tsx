import { Suspense } from "react"
import type { Metadata } from "next"
import { connection } from "next/server"

import { PageHeader } from "@/components/flowdesk/page-header"
import { AuthNotice } from "@/app/auth/_components/auth-notice"
import { requireMember } from "@/lib/auth/guards"

export const metadata: Metadata = { title: "Dashboard" }

// The studio dashboard inside the shell (U09a). U09b adds the greeting and the
// setup checklist; U39 the metrics.
export default function StudioDashboardPage({ params }: PageProps<"/w/[handle]/dashboard">) {
  return (
    <>
      <PageHeader eyebrow="Overview" title="Dashboard" />
      <Suspense fallback={null}>
        <Guard params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <AuthNotice />
      </Suspense>
    </>
  )
}

// The layout doesn't re-render on client navigation, so every page checks the
// membership itself on each request (SI-BR-10); anyone else gets the 404.
async function Guard({ params }: Pick<PageProps<"/w/[handle]/dashboard">, "params">) {
  await connection()
  await requireMember((await params).handle)
  return null
}
