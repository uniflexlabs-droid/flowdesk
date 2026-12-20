import "server-only"

import { track } from "@/lib/analytics"
import { ok, toInternal, type Result } from "@/lib/result"

import { removeMemberRpc } from "../data/team"
import type { MemberId } from "../schemas"
import { teamError, type TeamContext } from "./team-errors"

/**
 * Removes a team member. Never the Owner (TM-02); Admins remove Members only
 * (TM-01). The person loses access on their next request (SI-BR-10).
 */
export async function removeMember(ctx: TeamContext, { userId: target }: MemberId): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const { data, error } = await removeMemberRpc(supabase, workspaceId, target, requestId)
    if (error) return teamError(error, ctx, "identity.removeMember")
    await track("member_removed", { workspaceId, userId, requestId, role: data })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "identity.removeMember")
  }
}
