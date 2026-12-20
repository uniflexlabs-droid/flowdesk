import "server-only"

import { loadEntitlements } from "@/modules/entitlements/server"
import { ok, toInternal, type Result } from "@/lib/result"

import { listOpenMemberInvites, teamMembersRpc } from "../data/team"
import { inviteState, type InviteRole, type InviteState, type TeamRole } from "../domain/invitations"
import { teamError, type TeamContext } from "./team-errors"

export type TeamMember = {
  userId: string
  name: string | null
  email: string
  jobTitle: string | null
  role: TeamRole
  joinedAt: string
}

export type PendingInvite = {
  id: string
  email: string
  name: string | null
  role: InviteRole
  jobTitle: string | null
  /** "pending" or "expired"; accepted and cancelled invites aren't listed. */
  state: Extract<InviteState, "pending" | "expired">
  sentAt: string
  expiresAt: string
}

export type Team = {
  members: TeamMember[]
  /** Owner and Admin only; empty for Members (RLS). */
  invites: PendingInvite[]
  /** Staff plus live pending invites, against the plan's seats (null = unlimited). */
  seats: { used: number; limit: number | null }
}

/** Settings › Team (PG-02 §5.1, mvp-plan §3.5: Members read the list). */
export async function loadTeam(ctx: TeamContext, now: Date = new Date()): Promise<Result<Team>> {
  const { supabase, workspaceId, requestId } = ctx
  try {
    const [members, invites, entitlements] = await Promise.all([
      teamMembersRpc(supabase, workspaceId),
      listOpenMemberInvites(supabase, workspaceId),
      loadEntitlements({ supabase, workspaceId, requestId }),
    ])
    if (members.error) return teamError(members.error, ctx, "identity.loadTeam.members")
    if (invites.error) return teamError(invites.error, ctx, "identity.loadTeam.invites")
    if (!entitlements.ok) return entitlements

    const seats = entitlements.data["seats.included"]
    return ok({
      members: members.data.map((row) => ({
        userId: row.user_id,
        name: row.full_name ?? null,
        email: row.email,
        jobTitle: row.job_title ?? null,
        role: row.role as TeamRole,
        joinedAt: row.joined_at,
      })),
      invites: invites.data.map((row) => ({
        id: row.id,
        email: row.email,
        name: row.name,
        role: row.role as InviteRole,
        jobTitle: row.job_title,
        state: inviteState({ status: "pending", expiresAt: row.expires_at }, now) as "pending" | "expired",
        sentAt: row.sent_at,
        expiresAt: row.expires_at,
      })),
      seats: { used: seats?.used ?? 0, limit: seats?.enabled === false ? 0 : (seats?.limit ?? null) },
    })
  } catch (error) {
    return toInternal(error, requestId, "identity.loadTeam")
  }
}
