import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { err, ok, type Result } from "@/lib/result"
import { logger } from "@/lib/logger"

import type { Entitlements } from "../domain/entitlements"
import { readEntitlements } from "../data/entitlements"
import { readWorkspacePlan, type WorkspacePlan } from "../data/subscriptions"

type Input = { supabase: SupabaseClient<Database>; workspaceId: string; requestId: string }

/**
 * The workspace's entitlements, one database call (PR-BR-01). Pages and the
 * shell share it through a React cache in the route; `can` and `remaining`
 * then answer from this list.
 */
export async function loadEntitlements({ supabase, workspaceId, requestId }: Input): Promise<Result<Entitlements>> {
  const { data, error } = await readEntitlements(supabase, workspaceId)
  if (error) {
    logger.warn("entitlements_load_failed", { requestId, code: error.code })
    return err(error.code === "42501" ? "FORBIDDEN" : "INTERNAL", requestId)
  }
  return ok(data)
}

/** The open subscription for Settings › Plan and the plan card (Owner and Admin). */
export async function loadWorkspacePlan({ supabase, workspaceId, requestId }: Input): Promise<Result<WorkspacePlan | null>> {
  const { data, error } = await readWorkspacePlan(supabase, workspaceId)
  if (error) {
    logger.warn("workspace_plan_load_failed", { requestId, code: error.code })
    return err(error.code === "42501" ? "FORBIDDEN" : "INTERNAL", requestId)
  }
  return ok(data)
}
