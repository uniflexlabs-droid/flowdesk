import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

import type { WorkspaceSetup } from "../schemas"

type Client = SupabaseClient<Database>

export type DataResult<T> = { data: T; error: null } | { data: null; error: PostgrestError }

/** The first workspace the user belongs to, in any role, or null. */
export async function findAnyMembership(
  supabase: Client,
  userId: string,
): Promise<DataResult<{ workspaceId: string } | null>> {
  const { data, error } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", userId)
    .limit(1)
  if (error) return { data: null, error }
  const row = data[0]
  return { data: row ? { workspaceId: row.workspace_id } : null, error: null }
}

/**
 * create_workspace as the signed-in user: the workspace and its Owner
 * membership in one transaction, idempotent per account (U06, ID-01).
 */
export async function createWorkspaceRpc(supabase: Client, input: WorkspaceSetup): Promise<DataResult<string>> {
  const { data, error } = await supabase.rpc("create_workspace", {
    p_name: input.workspaceName,
    p_kind: input.kind,
    p_full_name: input.fullName,
    ...(input.teamSizeBand ? { p_team_size_band: input.teamSizeBand } : {}),
  })
  if (error) return { data: null, error }
  return { data, error: null }
}
