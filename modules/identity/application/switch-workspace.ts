import type { SupabaseClient } from "@supabase/supabase-js"

import { track } from "@/lib/analytics"
import { loadMembership } from "@/lib/auth/guards"
import type { Database } from "@/lib/database.types"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { setLastWorkspaceRpc } from "../data/landing"
import { workspaceLandingPath } from "../domain/landing"
import type { SwitchWorkspace } from "../schemas"

export type SwitchWorkspaceContext = {
  /** The user-scoped client: membership is checked by the database's policies. */
  supabase: SupabaseClient<Database>
  /** From the verified session. */
  userId: string
  requestId: string
}

/**
 * Opens another workspace from the account menu (PG-02 §6): checks the caller
 * belongs to it, remembers it as the last-used workspace and returns that
 * workspace's landing page for their role. A workspace they aren't in gives
 * NOT_FOUND, the same as one that doesn't exist.
 */
export async function switchWorkspace(
  { supabase, userId, requestId }: SwitchWorkspaceContext,
  { handle }: SwitchWorkspace,
): Promise<Result<{ path: string }>> {
  try {
    const lookup = await loadMembership(supabase, userId, handle)
    if (lookup.status === "none") return err("NOT_FOUND", requestId)
    // A past handle: the workspace root sends the person on and remembers it.
    if (lookup.status === "moved") return ok({ path: `/w/${encodeURIComponent(lookup.handle)}` })

    const { workspace, membership } = lookup
    const remembered = await setLastWorkspaceRpc(supabase, workspace.id)
    if (remembered.error) return toInternal(remembered.error, requestId, "identity.switchWorkspace.setLast")

    await track("workspace_switched", { workspaceId: workspace.id, userId, requestId, role: membership.role })
    return ok({ path: workspaceLandingPath(workspace.handle, membership.role) })
  } catch (error) {
    return toInternal(error, requestId, "identity.switchWorkspace")
  }
}
