import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

type Client = SupabaseClient<Database>

export type WorkspacePlan = {
  /** For analytics and display only. Code never decides by plan key or name (PR-BR-03). */
  planKey: string
  planName: string
  status: "trialing" | "active" | "past_due" | "free" // plan-name-ok: subscription status
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  foundingMember: boolean
}

export type DataResult<T> = { data: T; error: null } | { data: null; error: PostgrestError }

const STATUSES = new Set<WorkspacePlan["status"]>(["trialing", "active", "past_due", "free"]) // plan-name-ok: subscription status

/**
 * The workspace's open subscription through workspace_plan (Owner and Admin
 * only), or null when it has none. Runs as the signed-in user.
 */
export async function readWorkspacePlan(supabase: Client, workspaceId: string): Promise<DataResult<WorkspacePlan | null>> {
  const { data, error } = await supabase.rpc("workspace_plan", { p_workspace_id: workspaceId })
  if (error) return { data: null, error }
  const row = data[0]
  if (!row) return { data: null, error: null }
  const status = STATUSES.has(row.status as WorkspacePlan["status"]) ? (row.status as WorkspacePlan["status"]) : "free" // plan-name-ok: subscription status
  return {
    data: {
      planKey: row.plan_key,
      planName: row.plan_name,
      status,
      trialEndsAt: row.trial_ends_at,
      currentPeriodEnd: row.current_period_end,
      foundingMember: row.founding_member,
    },
    error: null,
  }
}
