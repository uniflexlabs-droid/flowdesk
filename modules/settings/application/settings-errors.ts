import "server-only"

import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { err, toInternal, type Result } from "@/lib/result"

// Turns the settings functions' and checks' errors (u12_workspace_settings,
// u12_payments_documents, u12_delete_workspace)
// into Result codes, so every use case answers the same way.

export type SettingsContext = {
  /** The user-scoped client: the database checks the caller's role. */
  supabase: SupabaseClient<Database>
  /** From the verified session. */
  userId: string
  workspaceId: string
  requestId: string
}

/** Messages the settings functions raise on purpose: safe to show as they are. */
const SAFE_MESSAGES = new Set([
  "This handle is taken",
  "This handle is reserved",
  "Use 3 to 40 lowercase letters, numbers and single hyphens",
  "Workspace name must be 2 to 60 characters",
  "Pick a time zone from the list",
  "Only the Owner can switch to Business",
  "This workspace is already a Business workspace",
  "Your plan doesn't include portal branding",
  "Your plan doesn't include automatic payment reminders",
  "Only the Owner can delete the workspace",
])

export const DELETE_NAME_MISMATCH_MESSAGE = "Type the workspace name exactly as shown."

export const BRANDING_NOT_IN_PLAN_MESSAGE = "Your plan doesn't include portal branding."
export const REMINDERS_NOT_IN_PLAN_MESSAGE = "Your plan doesn't include automatic payment reminders."

/** The database's 53400 says which feature is missing (u12_workspace_settings, u12_payments_documents). */
const NOT_IN_PLAN: Record<string, string> = {
  "Your plan doesn't include automatic payment reminders": REMINDERS_NOT_IN_PLAN_MESSAGE,
}

const safe = (error: PostgrestError) => (SAFE_MESSAGES.has(error.message) ? { message: error.message } : undefined)

export function settingsError(error: PostgrestError, requestId: string, context: string): Result<never> {
  switch (error.code) {
    case "42501":
      return err("FORBIDDEN", requestId, safe(error))
    case "23505":
      return err("CONFLICT", requestId, safe(error))
    case "22023":
      return err("VALIDATION", requestId, safe(error))
    // A check constraint or the state's foreign key: the schemas catch these
    // first, so reaching here means a request that skipped them.
    case "23514":
    case "23503":
      return err("VALIDATION", requestId)
    case "53400":
      return err("LIMIT_REACHED", requestId, { message: NOT_IN_PLAN[error.message] ?? BRANDING_NOT_IN_PLAN_MESSAGE })
    case "28000":
      return err("UNAUTHENTICATED", requestId)
    default:
      return toInternal(error, requestId, context)
  }
}
