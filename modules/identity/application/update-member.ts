import "server-only"

import { ok, toInternal, type Result } from "@/lib/result"

import { updateMemberRpc } from "../data/team"
import type { UpdateMember } from "../schemas"
import { teamError, type TeamContext } from "./team-errors"

/** Changes a team member's access or job title. Admin access is the Owner's to give or take (TM-01). */
export async function updateMember(ctx: TeamContext, input: UpdateMember): Promise<Result<void>> {
  try {
    const { error } = await updateMemberRpc(ctx.supabase, { workspaceId: ctx.workspaceId, ...input, requestId: ctx.requestId })
    if (error) return teamError(error, ctx, "identity.updateMember")
    return ok()
  } catch (error) {
    return toInternal(error, ctx.requestId, "identity.updateMember")
  }
}
