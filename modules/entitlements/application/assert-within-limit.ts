import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { err, ok, type Result } from "@/lib/result"

import { fitsWithinLimit } from "../domain/entitlements"
import type { FeatureKey } from "../domain/feature-keys"
import { limitReachedMessage } from "../domain/usage"
import { loadEntitlements } from "./load-entitlements"

type Input = {
  supabase: SupabaseClient<Database>
  workspaceId: string
  requestId: string
  key: FeatureKey
  /** How many the action adds (bytes for storage). */
  adding?: number
}

/**
 * Ok when `adding` more of a limited feature fits, else LIMIT_REACHED with a
 * sentence about the limit (U10). Use cases call it before they create; the
 * database repeats its own checks (the seat check in accept_invitation), and
 * limitReachedFromDb gives those the same answer.
 */
export async function assertWithinLimit({ supabase, workspaceId, requestId, key, adding = 1 }: Input): Promise<Result<void>> {
  const loaded = await loadEntitlements({ supabase, workspaceId, requestId })
  if (!loaded.ok) return loaded
  if (fitsWithinLimit(loaded.data, key, adding)) return ok()
  const message = limitReachedMessage(loaded.data, key) ?? undefined
  return err("LIMIT_REACHED", requestId, message ? { message } : undefined)
}

/** Postgres raises 53400 when a database check finds a limit reached (U10a). */
export const LIMIT_SQLSTATE = "53400"

/**
 * Turns a database error into LIMIT_REACHED when it is a limit error, so a
 * check that only the database can make reads the same as assertWithinLimit.
 * Returns null for any other error.
 */
export function limitReachedFromDb(error: { code?: string } | null | undefined, requestId: string): Result<never> | null {
  if (error?.code !== LIMIT_SQLSTATE) return null
  return err("LIMIT_REACHED", requestId)
}
