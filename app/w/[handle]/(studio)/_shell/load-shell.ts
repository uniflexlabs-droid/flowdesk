import "server-only"

import { cache } from "react"

import { requireMember } from "@/lib/auth/guards"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { loadAccountMenu, setLastWorkspace } from "@/modules/identity/server"

/**
 * Everything the studio shell needs, once per request (React cache): the
 * membership check (anyone else gets the 404; SI-BR-10), the last-used
 * workspace, and the account menu. The sidebar and top bar both call it.
 */
export const loadShell = cache(async (handle: string) => {
  const access = await requireMember(handle)
  const supabase = await createClient()
  const requestId = await getRequestId()
  const [menu] = await Promise.all([
    loadAccountMenu({ supabase, userId: access.user.userId, requestId }),
    setLastWorkspace(supabase, access.workspace.id),
  ])
  if (!menu.ok) throw new Error(`Account menu failed (request ${requestId})`)
  return { ...access, requestId, menu: menu.data }
})
