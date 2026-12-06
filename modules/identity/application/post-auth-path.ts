import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { logAuthIssue } from "@/lib/auth/log"
import { withNotice, type NoticeKey } from "@/lib/auth/notices"
import { safeNext } from "@/lib/auth/redirect"
import { newRequestId } from "@/lib/request-id"

import { resolveLanding } from "../domain/landing"
import { loadLanding } from "./load-landing"

/** Where to go when the memberships can't be read: it retries and shows the error page. */
export const LANDING_RETRY_PATH = "/dashboard"

/**
 * Where to send a user who has just got a session (password, code, link,
 * Google), finished setup or a reset, or opened a page meant for signed-out
 * people: PG-02 §4 through resolveLanding.
 *
 * `next` goes through safeNext first, so an unsafe or off-site value counts as
 * no deep link (U08-AC-01). A deep link the person can't open lands on their
 * usual page with the `no-access` notice; otherwise `notice` is added.
 */
export async function resolvePostAuthPath(
  supabase: SupabaseClient<Database>,
  next?: string | null,
  { notice, requestId = newRequestId() }: { notice?: NoticeKey; requestId?: string } = {},
): Promise<string> {
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const claims = claimsData?.claims
  if (claimsError || !claims?.sub) {
    logAuthIssue("post-auth:getClaims", claimsError)
    return "/auth/login"
  }

  const loaded = await loadLanding({ supabase, userId: claims.sub, requestId })
  if (!loaded.ok) return LANDING_RETRY_PATH

  const landing = resolveLanding({ ...loaded.data, next: safeNext(next, null) })
  const shown = landing.notice ?? notice
  return shown ? withNotice(landing.path, shown) : landing.path
}
