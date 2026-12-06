import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { logger } from "@/lib/logger"

import { setLastWorkspaceRpc } from "../data/landing"

/**
 * Remembers the workspace the caller just opened, for their next landing
 * (PG-02 §4 row 4). Best effort: a failure is logged and never shown.
 */
export async function setLastWorkspace(supabase: SupabaseClient<Database>, workspaceId: string): Promise<void> {
  const { error } = await setLastWorkspaceRpc(supabase, workspaceId)
  if (error) logger.warn("set_last_workspace_failed", { code: error.code })
}
