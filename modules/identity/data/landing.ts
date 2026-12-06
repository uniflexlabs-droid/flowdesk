import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

import type { LandingMembership } from "../domain/landing"
import type { DataResult } from "./workspaces"

type Client = SupabaseClient<Database>

/** The caller's memberships in workspaces that aren't deleted (PG-02 §8). */
export async function listLandingMemberships(
  supabase: Client,
  userId: string,
): Promise<DataResult<LandingMembership[]>> {
  const { data, error } = await supabase
    .from("workspace_members")
    .select("workspace_id, role, created_at, workspaces!inner(handle, deleted_at)")
    .eq("user_id", userId)
    .is("workspaces.deleted_at", null)
  if (error) return { data: null, error }
  return {
    data: data.map((row) => ({
      workspaceId: row.workspace_id,
      handle: row.workspaces.handle,
      role: row.role,
      joinedAt: row.created_at,
    })),
    error: null,
  }
}

/** The workspace the caller last opened, as their profile remembers it. */
export async function findLastWorkspaceId(supabase: Client, userId: string): Promise<DataResult<string | null>> {
  const { data, error } = await supabase.from("profiles").select("last_workspace_id").eq("id", userId).maybeSingle()
  if (error) return { data: null, error }
  return { data: data?.last_workspace_id ?? null, error: null }
}

/** set_last_workspace as the caller; the function refuses non-members. */
export async function setLastWorkspaceRpc(supabase: Client, workspaceId: string): Promise<DataResult<null>> {
  const { error } = await supabase.rpc("set_last_workspace", { p_workspace_id: workspaceId })
  if (error) return { data: null, error }
  return { data: null, error: null }
}
