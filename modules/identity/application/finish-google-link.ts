import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import { logAuthIssue } from "@/lib/auth/log"
import type { Database } from "@/lib/database.types"

import { googleEmailMatches } from "../domain/account"

export type GoogleLinkOutcome = "linked" | "mismatch" | "failed"

/**
 * After "Link Google" comes back through /auth/callback. One email is one
 * account (PG-01 §3): a Google account with another email is unlinked again
 * at once, so it never becomes a way into this account.
 */
export async function finishGoogleLink(supabase: SupabaseClient<Database>): Promise<GoogleLinkOutcome> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    logAuthIssue("googleLink:getUser", error)
    return "failed"
  }
  const google = data.user.identities?.find((identity) => identity.provider === "google")
  if (!google) return "failed"

  const googleEmail = typeof google.identity_data?.email === "string" ? google.identity_data.email : null
  if (googleEmailMatches(data.user.email, googleEmail)) return "linked"

  const unlinked = await supabase.auth.unlinkIdentity(google)
  if (unlinked.error) logAuthIssue("googleLink:unlinkMismatch", unlinked.error)
  logAuthIssue("googleLink:mismatch", { code: "google_email_mismatch" })
  return "mismatch"
}
