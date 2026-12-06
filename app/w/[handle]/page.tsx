import { Suspense } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { requireAccess } from "@/lib/auth/guards"
import { workspaceLandingPath } from "@/modules/identity"

// The workspace root sends each role to its own page (PG-02 §4). The guards
// send old handles here, so a renamed workspace's links still land.
export default function WorkspaceRootPage({ params }: PageProps<"/w/[handle]">) {
  return (
    <Suspense fallback={null}>
      <ToLanding params={params} />
    </Suspense>
  )
}

async function ToLanding({ params }: Pick<PageProps<"/w/[handle]">, "params">): Promise<never> {
  await connection()
  const { handle } = await params
  const { workspace, membership } = await requireAccess(handle)
  redirect(workspaceLandingPath(workspace.handle, membership.role))
}
