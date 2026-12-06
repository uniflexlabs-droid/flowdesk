import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { ok, toInternal, type Result } from "@/lib/result"

import type { LandingInput } from "../domain/landing"
import { findLastWorkspaceId, listLandingMemberships } from "../data/landing"

export type LoadLandingContext = {
  /** The user-scoped client (lib/server.ts): the database decides what is visible. */
  supabase: SupabaseClient<Database>
  /** From the verified session. */
  userId: string
  requestId: string
}

/** Everything resolveLanding needs except the request's own `next` and invite. */
export type LoadedLanding = Required<Pick<LandingInput, "memberships" | "lastWorkspaceId" | "hadWorkspace">>

/**
 * The caller's memberships and last-used workspace. Read on every sign-in and
 * landing, never cached in the session (SI-BR-10).
 */
export async function loadLanding({ supabase, userId, requestId }: LoadLandingContext): Promise<Result<LoadedLanding>> {
  const [memberships, last] = await Promise.all([
    listLandingMemberships(supabase, userId),
    findLastWorkspaceId(supabase, userId),
  ])
  if (memberships.error) return toInternal(memberships.error, requestId, "identity.loadLanding.memberships")
  if (last.error) return toInternal(last.error, requestId, "identity.loadLanding.lastWorkspace")
  return ok({
    memberships: memberships.data,
    lastWorkspaceId: last.data,
    hadWorkspace: last.data !== null,
  })
}
