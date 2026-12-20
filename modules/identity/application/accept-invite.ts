import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import { track } from "@/lib/analytics"
import type { Database } from "@/lib/database.types"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { acceptInvitationRpc, peekInvitationRpc, setOwnNameIfMissing, workspaceHandle } from "../data/team"
import { daysSince } from "../domain/invitations"
import { workspaceLandingPath, type WorkspaceRole } from "../domain/landing"
import type { AcceptInvite } from "../schemas"
import { INVITE_NO_SEAT_MESSAGE, INVITE_UNUSABLE_MESSAGE, INVITE_WRONG_EMAIL_MESSAGE, teamError } from "./team-errors"

export type AcceptInviteContext = {
  supabase: SupabaseClient<Database>
  /** From the verified session. */
  userId: string
  requestId: string
}

export type AcceptInviteOutput = { workspaceId: string; role: WorkspaceRole; path: string }

/**
 * Joins the invite's workspace with the invite's role (SI-BR-06, SI-BR-07)
 * and returns that role's landing page. Repeating it returns the same
 * membership (SI-AC-08); only the first acceptance is tracked. A new invitee's
 * `fullName` is saved first, and only if their profile has no name yet.
 */
export async function acceptInvite(
  { supabase, userId, requestId }: AcceptInviteContext,
  { token, fullName }: AcceptInvite,
): Promise<Result<AcceptInviteOutput>> {
  try {
    if (fullName) {
      const named = await setOwnNameIfMissing(supabase, userId, fullName)
      if (named.error) return toInternal(named.error, requestId, "identity.acceptInvite.name")
    }

    // Read first, for `invite_accepted`'s properties; the accept below
    // re-checks everything under a lock.
    const before = await peekInvitationRpc(supabase, token)
    if (before.error) return toInternal(before.error, requestId, "identity.acceptInvite.peek")

    const { data, error } = await acceptInvitationRpc(supabase, token)
    if (error) {
      if (error.code === "42501") return err("FORBIDDEN", requestId, { message: INVITE_WRONG_EMAIL_MESSAGE })
      // The invitee can't read the workspace's plan, so no seat count here.
      if (error.code === "53400") return err("LIMIT_REACHED", requestId, { message: INVITE_NO_SEAT_MESSAGE })
      return teamError(error, { supabase, workspaceId: "", requestId }, "identity.acceptInvite", INVITE_UNUSABLE_MESSAGE)
    }

    const handle = await workspaceHandle(supabase, data.workspace_id)
    if (handle.error || !handle.data) return toInternal(handle.error ?? new Error("Joined workspace not visible"), requestId, "identity.acceptInvite.handle")

    if (before.data.state === "pending") {
      await track("invite_accepted", {
        workspaceId: data.workspace_id,
        userId,
        requestId,
        kind: before.data.kind,
        role: data.role,
        days_since_sent: daysSince(before.data.sent_at),
      })
    }
    return ok({ workspaceId: data.workspace_id, role: data.role, path: workspaceLandingPath(handle.data.handle, data.role) })
  } catch (error) {
    return toInternal(error, requestId, "identity.acceptInvite")
  }
}
