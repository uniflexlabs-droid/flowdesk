import { Suspense } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { isNoticeKey } from "@/lib/auth/notices"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { LANDING_RETRY_PATH, resolvePostAuthPath } from "@/modules/identity/server"

import { param } from "../auth/_components/search-params"

// /dashboard has no page of its own: it sends people to their landing page
// (PG-02 §4), keeping a one-time ?notice. Proxy's redirect for signed-in
// visitors to auth pages, and old links, end up here.
export default function DashboardRedirect({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={null}>
      <ToLanding searchParams={searchParams} />
    </Suspense>
  )
}

async function ToLanding({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">): Promise<never> {
  await connection()
  const notice = param((await searchParams).notice)
  const supabase = await createClient()
  const path = await resolvePostAuthPath(supabase, null, {
    notice: isNoticeKey(notice) ? notice : undefined,
    requestId: await getRequestId(),
  })
  // Memberships couldn't be read: show the error page instead of looping.
  if (path === LANDING_RETRY_PATH) throw new Error("Could not resolve the landing page")
  redirect(path)
}
