import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import { track } from "@/lib/analytics"
import type { Database } from "@/lib/database.types"

// Settings › Account (U12e). Every use case acts on the signed-in person only
// (ST-01); the workspace is where they opened Settings, for analytics.

export type AccountContext = {
  /** The user-scoped client: RLS and Auth act on the session's user only. */
  supabase: SupabaseClient<Database>
  /** From the verified session. */
  userId: string
  workspaceId: string
  requestId: string
}

export const ACCOUNT_ERRORS = {
  wrongPassword: "That's not your current password.",
  tooManyTries: "Too many tries. Wait 15 minutes, then try again.",
  avatarMissing: "We couldn't find the uploaded photo. Upload it again.",
  onlySignIn: "Google is your only way to sign in. Set a password first.",
} as const

/** settings_updated for the Account section: the field group, never a value. */
export function trackAccountUpdate({ workspaceId, userId, requestId }: AccountContext, field: string) {
  return track("settings_updated", { workspaceId, userId, requestId, section: "account", field })
}
