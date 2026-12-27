import "server-only"

import { refresh } from "next/cache"
import { z } from "zod"

import { loadMembership } from "@/lib/auth/guards"
import { err, type Result } from "@/lib/result"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import type { SettingsContext } from "@/modules/settings/server"

// The settings actions' first steps (CLAUDE.md rule 12): the session, the
// workspace from the handle, and the role. Workspace settings are Owner and
// Admin (ST-01); conversion is Owner only (ST-05). The database checks again.

const handleSchema = z.string().trim().toLowerCase().min(3).max(40)

export type SettingsAccess = { ok: true; ctx: SettingsContext } | { ok: false; result: Result<never> }

/**
 * Who may open a Settings action: the Owner and Admins (ST-01); with
 * `ownerOnly`, the Owner; with `anyStaff`, every staff member (Account, U12e:
 * your account is your own, wherever you open it).
 */
export async function settingsManager(
  handle: unknown,
  { ownerOnly = false, anyStaff = false } = {},
): Promise<SettingsAccess> {
  const requestId = await getRequestId()
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return { ok: false, result: err("UNAUTHENTICATED", requestId) }

  const parsedHandle = handleSchema.safeParse(handle)
  if (!parsedHandle.success) return { ok: false, result: err("NOT_FOUND", requestId) }

  const lookup = await loadMembership(supabase, userId, parsedHandle.data)
  // Removed, moved or never a member: the same answer as a page that doesn't exist.
  if (lookup.status !== "member") return { ok: false, result: err("NOT_FOUND", requestId) }
  const { role } = lookup.membership
  const allowed = ownerOnly
    ? role === "owner"
    : anyStaff
      ? role !== "client"
      : role === "owner" || role === "admin"
  if (!allowed) return { ok: false, result: err("FORBIDDEN", requestId) }

  return { ok: true, ctx: { supabase, userId, workspaceId: lookup.workspace.id, requestId } }
}

export function invalid(error: z.ZodError, requestId: string): Result<never> {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form"
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message]
  }
  return err("VALIDATION", requestId, { fieldErrors })
}

/** Refreshes the page's data after a successful change. */
export function done<T>(result: Result<T>): Result<T> {
  if (result.ok) refresh()
  return result
}
