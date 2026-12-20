import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

import { toEntitlements, type Entitlements } from "../domain/entitlements"
import type { DataResult } from "./subscriptions"

type Client = SupabaseClient<Database>

/**
 * Every feature of the workspace with its effective value and live usage,
 * through workspace_entitlements (any staff member; clients and outsiders get
 * 42501). Runs as the signed-in user.
 */
export async function readEntitlements(supabase: Client, workspaceId: string): Promise<DataResult<Entitlements>> {
  const { data, error } = await supabase.rpc("workspace_entitlements", { p_workspace_id: workspaceId })
  if (error) return { data: null, error }
  // The generated types call these columns non-null; SQL returns null for
  // "unlimited" (limit_value) and for flags (used).
  const rows = data.map((row) => ({
    key: row.key,
    kind: row.kind,
    unit: (row.unit as string | null) ?? null,
    enabled: row.enabled,
    limit_value: (row.limit_value as number | null) ?? null,
    used: (row.used as number | null) ?? null,
  }))
  return { data: toEntitlements(rows), error: null }
}
