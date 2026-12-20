import "server-only"

import { ok, toInternal, type Result } from "@/lib/result"

import { transferOwnershipRpc } from "../data/team"
import type { MemberId } from "../schemas"
import { teamError, type TeamContext } from "./team-errors"

/**
 * Makes an Admin the Owner; the caller becomes an Admin (TM-02). Only the
 * Owner may, and never to someone who owns another workspace (SU-BR-08).
 * The screen asks the Owner to type to confirm (U11b).
 */
export async function transferOwnership(ctx: TeamContext, { userId: newOwnerId }: MemberId): Promise<Result<void>> {
  try {
    const { error } = await transferOwnershipRpc(ctx.supabase, ctx.workspaceId, newOwnerId, ctx.requestId)
    if (error) return teamError(error, ctx, "identity.transferOwnership")
    return ok()
  } catch (error) {
    return toInternal(error, ctx.requestId, "identity.transferOwnership")
  }
}
