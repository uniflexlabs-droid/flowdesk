import "server-only"

import { track } from "@/lib/analytics"
import { logger } from "@/lib/logger"
import { rateLimit } from "@/lib/rate-limit"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { inviteMemberRpc } from "../data/team"
import type { InviteMember } from "../schemas"
import { queueInviteEmail } from "./queue-invite-email"
import { teamError, type TeamContext } from "./team-errors"

/** PG-02 §9: invites per workspace, and per invited address, each hour. */
export const INVITE_LIMITS = {
  perWorkspace: { windowSeconds: 3600, maxHits: 20 },
  perEmail: { windowSeconds: 3600, maxHits: 3 },
} as const

export type InviteMemberOutput = { invitationId: string; resent: boolean }

/**
 * Invites a team member by email (PG-02 §5.1). Inviting an address that
 * already has a pending invite resends it (SI-BR-04). The database decides
 * who may invite whom and whether a seat is free (SI-D-05, TM-01, TM-03).
 * If the invite is saved but the email can't be queued, the result is
 * EXTERNAL ("Saved, but we couldn't send it") and the invite stays: resending
 * sends it again.
 */
export async function inviteMember(ctx: TeamContext, input: InviteMember): Promise<Result<InviteMemberOutput>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const byWorkspace = await rateLimit("invite_send", `ws:${workspaceId}`, INVITE_LIMITS.perWorkspace, requestId)
    if (!byWorkspace.ok) return byWorkspace
    const byEmail = await rateLimit("invite_send", `email:${input.email}`, INVITE_LIMITS.perEmail, requestId)
    if (!byEmail.ok) return byEmail

    const { data, error } = await inviteMemberRpc(supabase, { workspaceId, ...input, requestId })
    if (error) return teamError(error, ctx, "identity.inviteMember")

    let emailed = true
    try {
      await queueInviteEmail({
        invitationId: data.invitation_id,
        to: input.email,
        token: data.token,
        role: input.role,
        workspaceName: data.workspace_name,
        inviterName: data.inviter_name,
        expiresAt: data.expires_at,
      })
    } catch (error) {
      emailed = false
      logger.error("invite_email_not_queued", {
        requestId,
        invitationId: data.invitation_id,
        errorMessage: error instanceof Error ? error.message : String(error),
      })
    }

    await track("invite_sent", { workspaceId, userId, requestId, kind: "member", role: input.role, channel: "email", resent: data.resent })
    if (!emailed) return err("EXTERNAL", requestId)
    return ok({ invitationId: data.invitation_id, resent: data.resent })
  } catch (error) {
    return toInternal(error, requestId, "identity.inviteMember")
  }
}
