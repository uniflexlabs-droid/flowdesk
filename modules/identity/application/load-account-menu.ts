import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { ok, toInternal, type Result } from "@/lib/result"

import { findFullName, listMyWorkspaceRows, type MyWorkspace } from "../data/landing"

export type { MyWorkspace }

export type LoadAccountMenuContext = {
  /** The user-scoped client: the database decides what is visible. */
  supabase: SupabaseClient<Database>
  userId: string
  requestId: string
}

export type AccountMenu = { fullName: string | null; workspaces: MyWorkspace[] }

/**
 * The account menu (PG-02 §6): the caller's name and every workspace they
 * belong to, in any role, for the switcher. Read on every request (SI-BR-10).
 */
export async function loadAccountMenu({
  supabase,
  userId,
  requestId,
}: LoadAccountMenuContext): Promise<Result<AccountMenu>> {
  const [workspaces, fullName] = await Promise.all([
    listMyWorkspaceRows(supabase, userId),
    findFullName(supabase, userId),
  ])
  if (workspaces.error) return toInternal(workspaces.error, requestId, "identity.loadAccountMenu.workspaces")
  if (fullName.error) return toInternal(fullName.error, requestId, "identity.loadAccountMenu.fullName")
  return ok({ fullName: fullName.data, workspaces: workspaces.data })
}
