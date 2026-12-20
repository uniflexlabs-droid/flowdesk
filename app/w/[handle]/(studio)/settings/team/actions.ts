"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { loadMembership } from "@/lib/auth/guards"
import { err, ok, type Result } from "@/lib/result"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import {
  invitationIdSchema,
  inviteMemberSchema,
  memberIdSchema,
  updateMemberSchema,
  type InvitationId,
} from "@/modules/identity"
import {
  cancelInvite,
  inviteMember,
  removeMember,
  resendInvite,
  transferOwnership,
  updateMember,
  type TeamContext,
} from "@/modules/identity/server"

// Settings › Team (U11b). Every action (CLAUDE.md rule 12): the session, then
// Zod, then the workspace from the handle and a staff role check, then one use
// case, then a Result. The browser sends IDs and form fields only; the role
// and workspace come from the database, which also decides each action.

const handleSchema = z.string().trim().toLowerCase().min(3).max(40)

type Managed = { ok: true; ctx: TeamContext } | { ok: false; result: Result<never> }

/** The caller's team context in this workspace, for Owner and Admin only. */
async function manager(handle: unknown): Promise<Managed> {
  const requestId = await getRequestId()
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return { ok: false, result: err("UNAUTHENTICATED", requestId) }

  const parsedHandle = handleSchema.safeParse(handle)
  if (!parsedHandle.success) return { ok: false, result: err("NOT_FOUND", requestId) }

  const lookup = await loadMembership(supabase, userId, parsedHandle.data)
  // Removed, or never a member: the same answer as a page that doesn't exist.
  if (lookup.status !== "member") return { ok: false, result: err("NOT_FOUND", requestId) }
  const { role } = lookup.membership
  if (role !== "owner" && role !== "admin") return { ok: false, result: err("FORBIDDEN", requestId) }

  return { ok: true, ctx: { supabase, userId, workspaceId: lookup.workspace.id, requestId } }
}

function invalid(error: z.ZodError, requestId: string): Result<never> {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form"
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message]
  }
  return err("VALIDATION", requestId, { fieldErrors })
}

/**
 * Refreshes the page's data after a change. EXTERNAL counts: the invite was
 * saved (and its link changed) but the email couldn't be queued.
 */
function done<T>(result: Result<T>): Result<T> {
  if (result.ok || result.error.code === "EXTERNAL") refresh()
  return result
}

export async function inviteMemberAction(handle: string, input: unknown): Promise<Result<{ resent: boolean }>> {
  const access = await manager(handle)
  if (!access.ok) return access.result
  const parsed = inviteMemberSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  const result = await inviteMember(access.ctx, parsed.data)
  return done(result.ok ? ok({ resent: result.data.resent }) : result)
}

export async function resendInviteAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await manager(handle)
  if (!access.ok) return access.result
  const parsed = invitationIdSchema.safeParse(input)
  if (!parsed.success) return err("NOT_FOUND", access.ctx.requestId)
  const result = await resendInvite(access.ctx, { invitationId: parsed.data.invitationId, channel: "email" })
  return done(result.ok ? ok() : result)
}

/** "Copy new link": a new link without an email; the earlier link stops working. */
export async function copyInviteLinkAction(handle: string, input: unknown): Promise<Result<{ link: string }>> {
  const access = await manager(handle)
  if (!access.ok) return access.result
  const parsed = invitationIdSchema.safeParse(input)
  if (!parsed.success) return err("NOT_FOUND", access.ctx.requestId)
  const { invitationId }: InvitationId = parsed.data
  const result = await resendInvite(access.ctx, { invitationId, channel: "copied_link" })
  if (!result.ok) return result
  if (!result.data.link) return err("INTERNAL", access.ctx.requestId)
  return done(ok({ link: result.data.link }))
}

export async function cancelInviteAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await manager(handle)
  if (!access.ok) return access.result
  const parsed = invitationIdSchema.safeParse(input)
  if (!parsed.success) return err("NOT_FOUND", access.ctx.requestId)
  return done(await cancelInvite(access.ctx, parsed.data))
}

export async function updateMemberAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await manager(handle)
  if (!access.ok) return access.result
  const parsed = updateMemberSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await updateMember(access.ctx, parsed.data))
}

export async function removeMemberAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await manager(handle)
  if (!access.ok) return access.result
  const parsed = memberIdSchema.safeParse(input)
  if (!parsed.success) return err("NOT_FOUND", access.ctx.requestId)
  return done(await removeMember(access.ctx, parsed.data))
}

export async function transferOwnershipAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await manager(handle)
  if (!access.ok) return access.result
  const parsed = memberIdSchema.safeParse(input)
  if (!parsed.success) return err("NOT_FOUND", access.ctx.requestId)
  return done(await transferOwnership(access.ctx, parsed.data))
}
