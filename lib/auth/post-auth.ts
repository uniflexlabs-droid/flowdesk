import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { logAuthIssue } from "@/lib/auth/log"
import { safeNext } from "@/lib/auth/redirect"

/**
 * Where to send a user who has just got a session (confirm link, code, OAuth)
 * or who opens a page meant for signed-out people.
 *
 * - A member of any workspace: their `next` (or /dashboard).
 * - Nobody's member yet: /onboarding, every time until they finish (SU-BR-07).
 *
 * Sign-up no longer collects a workspace (PG-01 §5), so nothing is created
 * here. U08b replaces the first rule with resolveLanding.
 */
export async function resolvePostAuthPath(
  supabase: SupabaseClient<Database>,
  next?: string | null
): Promise<string> {
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const claims = claimsData?.claims
  if (claimsError || !claims?.sub) {
    logAuthIssue("post-auth:getClaims", claimsError)
    return "/auth/login"
  }

  const membership = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", claims.sub)
    .limit(1)

  if (membership.error) {
    // The onboarding page re-checks membership and moves on if one exists.
    logAuthIssue("post-auth:membership", membership.error)
    return "/onboarding"
  }
  return membership.data.length > 0 ? safeNext(next) : "/onboarding"
}
