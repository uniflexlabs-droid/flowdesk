"use server"

import { redirect } from "next/navigation"

import { fromZod, type ActionResult } from "@/lib/auth/action-result"
import { AUTH_COPY } from "@/lib/auth/errors"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { workspaceSetupSchema } from "@/modules/identity"
import { createWorkspace, resolvePostAuthPath } from "@/modules/identity/server"

/**
 * Workspace setup (PG-01 §5 step 3). Session first, then Zod, then one use
 * case. The user comes from the verified session; the browser never sends a
 * user ID, role or workspace ID, and unknown keys are dropped (SU-AC-10).
 */
export async function setUpWorkspace(input: unknown): Promise<ActionResult> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) {
    return { ok: false, formError: AUTH_COPY.sessionEnded, formTone: "info" }
  }

  const parsed = workspaceSetupSchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)

  const requestId = await getRequestId()
  const result = await createWorkspace(
    { supabase, userId: data.claims.sub, requestId },
    parsed.data,
  )
  if (!result.ok) {
    const { code, message, fieldErrors } = result.error
    if (code === "UNAUTHENTICATED") return { ok: false, formError: AUTH_COPY.sessionEnded, formTone: "info" }
    if (fieldErrors) {
      const first = Object.fromEntries(
        Object.entries(fieldErrors).flatMap(([field, messages]) => (messages[0] ? [[field, messages[0]]] : [])),
      )
      return { ok: false, fieldErrors: first }
    }
    return { ok: false, formError: message }
  }

  // The new Owner lands on their workspace (PG-02 §4). A repeat lands there too,
  // without the "ready" notice twice.
  const notice = result.data.created ? "workspace-ready" : undefined
  redirect(await resolvePostAuthPath(supabase, null, { notice, requestId }))
}
