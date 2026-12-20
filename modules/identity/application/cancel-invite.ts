import "server-only"

import { ok, toInternal, type Result } from "@/lib/result"

import { cancelInvitationRpc } from "../data/team"
import type { InvitationId } from "../schemas"
import { teamError, type TeamContext } from "./team-errors"

/** Cancels a pending invite: its link stops working and its seat frees up (SI-BR-03). Safe to repeat. */
export async function cancelInvite(ctx: TeamContext, { invitationId }: InvitationId): Promise<Result<void>> {
  try {
    const { error } = await cancelInvitationRpc(ctx.supabase, invitationId, ctx.requestId)
    if (error) return teamError(error, ctx, "identity.cancelInvite")
    return ok()
  } catch (error) {
    return toInternal(error, ctx.requestId, "identity.cancelInvite")
  }
}
