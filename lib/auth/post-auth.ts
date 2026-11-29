import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { logAuthIssue } from "@/lib/auth/log"
import { safeNext } from "@/lib/auth/redirect"
import { workspaceKind, workspaceName } from "@/lib/auth/schemas"

/**
 * Where to send a user who has just got a session (confirm link, code, OAuth).
 *
 * 1. Already a member of a workspace: their `next` (or /dashboard).
 * 2. Email sign-up with kind and workspace_name in user metadata: create the
 *    workspace once through create_workspace, then /dashboard.
 * 3. Otherwise (Google, or a magic-link user without a workspace): /onboarding.
 *
 * Metadata is user-editable, so it is only used to name the user's own
 * workspace, never for authorization. The RPC creates it as auth.uid().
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
  if (membership.data.length > 0) return safeNext(next)

  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>
  const kind = workspaceKind.safeParse(metadata.kind)
  const name = workspaceName.safeParse(metadata.workspace_name)

  if (kind.success && name.success) {
    const created = await supabase.rpc("create_workspace", {
      p_name: name.data,
      p_kind: kind.data,
    })
    if (!created.error) return "/dashboard"
    logAuthIssue("post-auth:create_workspace", created.error)
  }

  return "/onboarding"
}
