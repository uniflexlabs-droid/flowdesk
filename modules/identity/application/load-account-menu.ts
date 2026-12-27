import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { ok, toInternal, type Result } from "@/lib/result"

import { avatarPublicUrl, readProfile } from "../data/account"
import { listMyWorkspaceRows, type MyWorkspace } from "../data/landing"

export type { MyWorkspace }

export type LoadAccountMenuContext = {
  /** The user-scoped client: the database decides what is visible. */
  supabase: SupabaseClient<Database>
  userId: string
  requestId: string
}

export type AccountMenu = { fullName: string | null; avatarUrl: string | null; workspaces: MyWorkspace[] }

/**
 * The account menu (PG-02 §6): the caller's name, photo (U12e) and every workspace they
 * belong to, in any role, for the switcher. Read on every request (SI-BR-10).
 */
export async function loadAccountMenu({
  supabase,
  userId,
  requestId,
}: LoadAccountMenuContext): Promise<Result<AccountMenu>> {
  const [workspaces, profile] = await Promise.all([listMyWorkspaceRows(supabase, userId), readProfile(supabase, userId)])
  if (workspaces.error) return toInternal(workspaces.error, requestId, "identity.loadAccountMenu.workspaces")
  if (profile.error) return toInternal(profile.error, requestId, "identity.loadAccountMenu.profile")
  const avatarPath = profile.data?.avatarPath ?? null
  return ok({
    fullName: profile.data?.fullName ?? null,
    avatarUrl: avatarPath ? avatarPublicUrl(supabase, avatarPath) : null,
    workspaces: workspaces.data,
  })
}
