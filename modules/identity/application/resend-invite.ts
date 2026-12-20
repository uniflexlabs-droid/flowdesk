import "server-only"

import { track } from "@/lib/analytics"
import { rateLimit } from "@/lib/rate-limit"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { resendInvitationRpc } from "../data/team"
import type { InviteRole } from "../domain/invitations"
import type { ResendInvite } from "../schemas"
import { INVITE_LIMITS } from "./invite-member"
import { inviteUrl, queueInviteEmail } from "./queue-invite-email"
import { teamError, type TeamContext } from "./team-errors"

export type ResendInviteOutput = { invitationId: string; expiresAt: string; link: string | null }

/**
 * A new link for a pending invite (SI-BR-03): the old link stops working and
 * the 7 days start again. `email` sends it; `copied_link` returns it to copy
 * instead ("Copy new link", founder 2026-12-20). Only the token's hash is
 * stored, so an earlier link can never be shown again.
 */
export async function resendInvite(ctx: TeamContext, { invitationId, channel }: ResendInvite): Promise<Result<ResendInviteOutput>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const byWorkspace = await rateLimit("invite_send", `ws:${workspaceId}`, INVITE_LIMITS.perWorkspace, requestId)
    if (!byWorkspace.ok) return byWorkspace

    const { data, error } = await resendInvitationRpc(supabase, invitationId, requestId)
    if (error) return teamError(error, ctx, "identity.resendInvite")
    // Client invites (U14) have their own screens and email.
    if (data.kind !== "member") return err("NOT_FOUND", requestId)
    const role = data.role as InviteRole

    if (channel === "email") {
      const byEmail = await rateLimit("invite_send", `email:${data.email.toLowerCase()}`, INVITE_LIMITS.perEmail, requestId)
      if (!byEmail.ok) return byEmail
      try {
        await queueInviteEmail({
          invitationId: data.invitation_id,
          to: data.email,
          token: data.token,
          role,
          workspaceName: data.workspace_name,
          inviterName: data.inviter_name,
          expiresAt: data.expires_at,
        })
      } catch {
        // The new link is live but unsent; resending again sends it.
        return err("EXTERNAL", requestId)
      }
    }

    await track("invite_sent", { workspaceId, userId, requestId, kind: "member", role, channel, resent: true })
    return ok({
      invitationId: data.invitation_id,
      expiresAt: data.expires_at,
      link: channel === "copied_link" ? inviteUrl(data.token) : null,
    })
  } catch (error) {
    return toInternal(error, requestId, "identity.resendInvite")
  }
}
