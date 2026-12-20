import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

import type { InviteRole } from "../domain/invitations"

// Team reads and writes (U11). Every write is a trusted database function
// (u11_team_invites) called with the user-scoped client, so the database
// checks the caller's role on each one.

type Client = SupabaseClient<Database>

export function inviteMemberRpc(
  supabase: Client,
  input: { workspaceId: string; email: string; name: string; jobTitle: string | null; role: InviteRole; requestId: string },
) {
  return supabase
    .rpc("invite_member", {
      p_workspace_id: input.workspaceId,
      p_email: input.email,
      p_name: input.name,
      p_job_title: input.jobTitle ?? "",
      p_role: input.role,
      p_request_id: input.requestId,
    })
    .single()
}

export function resendInvitationRpc(supabase: Client, invitationId: string, requestId: string) {
  return supabase.rpc("resend_invitation", { p_invitation_id: invitationId, p_request_id: requestId }).single()
}

export function cancelInvitationRpc(supabase: Client, invitationId: string, requestId: string) {
  return supabase.rpc("cancel_invitation", { p_invitation_id: invitationId, p_request_id: requestId })
}

export function updateMemberRpc(
  supabase: Client,
  input: { workspaceId: string; userId: string; role: InviteRole; jobTitle: string | null; requestId: string },
) {
  return supabase.rpc("update_member", {
    p_workspace_id: input.workspaceId,
    p_user_id: input.userId,
    p_role: input.role,
    p_job_title: input.jobTitle ?? "",
    p_request_id: input.requestId,
  })
}

export function removeMemberRpc(supabase: Client, workspaceId: string, userId: string, requestId: string) {
  return supabase.rpc("remove_member", { p_workspace_id: workspaceId, p_user_id: userId, p_request_id: requestId })
}

export function transferOwnershipRpc(supabase: Client, workspaceId: string, newOwnerId: string, requestId: string) {
  return supabase.rpc("transfer_ownership", {
    p_workspace_id: workspaceId,
    p_new_owner_id: newOwnerId,
    p_request_id: requestId,
  })
}

export function teamMembersRpc(supabase: Client, workspaceId: string) {
  return supabase.rpc("team_members", { p_workspace_id: workspaceId })
}

/** Member invites that are still open (pending, live or expired). RLS shows them to Owner and Admin only. */
export function listOpenMemberInvites(supabase: Client, workspaceId: string) {
  return supabase
    .from("invitations")
    .select("id, email, name, role, job_title, status, sent_at, expires_at")
    .eq("workspace_id", workspaceId)
    .eq("kind", "member")
    .eq("status", "pending")
    .order("sent_at", { ascending: false })
}

export function peekInvitationRpc(supabase: Client, token: string) {
  return supabase.rpc("peek_invitation", { p_token: token }).single()
}

export function acceptInvitationRpc(supabase: Client, token: string) {
  return supabase.rpc("accept_invitation", { p_token: token }).single()
}

/**
 * Sets the caller's own name only while it has none, so joining never
 * overwrites a name they chose (profiles: own row, full_name column grant).
 */
export function setOwnNameIfMissing(supabase: Client, userId: string, fullName: string) {
  return supabase
    .from("profiles")
    .update({ full_name: fullName })
    .eq("id", userId)
    .or("full_name.is.null,full_name.eq.")
}

/** The caller's own profile name, for the Accept screen's name field. */
export function ownFullName(supabase: Client, userId: string) {
  return supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle()
}

export function workspaceHandle(supabase: Client, workspaceId: string) {
  return supabase.from("workspaces").select("handle").eq("id", workspaceId).maybeSingle()
}

/**
 * For the "Invite your team" checklist item: staff other than the Owner, and
 * open member invites. Heads only; RLS shows invites to Owner and Admin only.
 */
export async function teamSetupCounts(supabase: Client, workspaceId: string) {
  const [staff, invites] = await Promise.all([
    supabase
      .from("workspace_members")
      .select("user_id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .in("role", ["admin", "member"]),
    supabase
      .from("invitations")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("kind", "member")
      .eq("status", "pending"),
  ])
  if (staff.error) throw staff.error
  if (invites.error) throw invites.error
  return { otherStaff: staff.count ?? 0, openInvites: invites.count ?? 0 }
}
