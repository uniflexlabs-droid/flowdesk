// Team and invite rules (mvp-plan U11, PG-02 §5). The database decides every
// action (u11_team_invites); these pure functions answer the same questions so
// screens show only what will work. Browser-safe.

import type { WorkspaceRole } from "./landing"

/** SI-BR-02: an invite works for 7 days after it was last sent. */
export const INVITE_VALID_DAYS = 7

export type InviteStatus = "pending" | "accepted" | "cancelled"
/** "expired" is never stored: it is a pending invite past `expiresAt`. */
export type InviteState = InviteStatus | "expired"

export function inviteState(invite: { status: InviteStatus; expiresAt: Date | string }, now: Date = new Date()): InviteState {
  if (invite.status !== "pending") return invite.status
  return new Date(invite.expiresAt).getTime() <= now.getTime() ? "expired" : "pending"
}

/** Whole days between sending and now, for `invite_accepted` (never negative). */
export function daysSince(sentAt: Date | string, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(sentAt).getTime()) / 86_400_000))
}

/**
 * The invited email, partly hidden for the wrong-account screen (PG-02 §9):
 * first character of the name, then dots. "asha@meraki.in" → "a•••@meraki.in".
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@")
  if (at <= 0) return "•••"
  return `${email.slice(0, 1)}•••${email.slice(at)}`
}

export type TeamRole = Extract<WorkspaceRole, "owner" | "admin" | "member">
export type InviteRole = Extract<WorkspaceRole, "admin" | "member">

/** SI-D-05, TM-01: the Owner invites Admins and Members, an Admin only Members. */
export function invitableRoles(actor: WorkspaceRole): InviteRole[] {
  if (actor === "owner") return ["admin", "member"]
  if (actor === "admin") return ["member"]
  return []
}

/** Resend, copy a new link or cancel: an Admin can't touch an Admin invite (TM-01). */
export function canManageInvite(actor: WorkspaceRole, inviteRole: WorkspaceRole): boolean {
  return actor === "owner" || (actor === "admin" && inviteRole === "member")
}

export type MemberAction = "edit" | "change-access" | "remove" | "make-owner"

/**
 * What `actor` may do to one team member (TM-01, TM-02). Nobody acts on the
 * Owner or on themselves here; an Admin edits and removes Members only; only
 * the Owner changes access, and ownership goes only to an Admin.
 */
export function canManageMember(
  actor: { role: WorkspaceRole; userId: string },
  target: { role: WorkspaceRole; userId: string },
  action: MemberAction,
): boolean {
  if (target.role === "owner" || target.role === "client" || target.userId === actor.userId) return false
  if (actor.role === "owner") return action !== "make-owner" || target.role === "admin"
  if (actor.role === "admin") return target.role === "member" && (action === "edit" || action === "remove")
  return false
}
