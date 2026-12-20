import "server-only"

import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js"

import { assertWithinLimit } from "@/modules/entitlements/server"
import type { Database } from "@/lib/database.types"
import { err, toInternal, type Result } from "@/lib/result"

// Turns the team functions' errors (u11_team_invites) into Result codes. The
// database is the only judge of who may do what; this keeps its answers the
// same in every use case.

/** Messages the team functions raise on purpose: safe to show as they are. */
const SAFE_MESSAGES = new Set([
  "Already in this workspace",
  "This person already owns a workspace",
  "Switch to Business to add your team",
  "Only the Owner can invite an Admin",
  "Only the Owner can change an Admin invite",
  "Only the Owner can change Admin access",
  "Only the Owner can remove an Admin",
  "Only the Owner can transfer ownership",
  "Ownership can only go to an Admin",
  "The Owner can't be removed",
  "Enter a valid email",
  "Name must be 1 to 80 characters",
  "Job title must be at most 80 characters",
  "Access must be Member or Admin",
])

/** PG-02 §5.3; the same words whatever the reason (PG-02 §8). */
export const INVITE_UNUSABLE_MESSAGE = "This invite has expired or was cancelled."
export const INVITE_WRONG_EMAIL_MESSAGE = "This invite is for a different email."
export const INVITE_NO_SEAT_MESSAGE = "This workspace has no free seats. Ask them to free one up, then try again."

export type TeamContext = {
  /** The user-scoped client: the database checks the caller's role. */
  supabase: SupabaseClient<Database>
  /** From the verified session. */
  userId: string
  workspaceId: string
  requestId: string
}

const safe = (error: PostgrestError) => (SAFE_MESSAGES.has(error.message) ? { message: error.message } : undefined)

export async function teamError(
  error: PostgrestError,
  { supabase, workspaceId, requestId }: Pick<TeamContext, "supabase" | "workspaceId" | "requestId">,
  context: string,
  notFoundMessage?: string,
): Promise<Result<never>> {
  switch (error.code) {
    case "42501":
      return err("FORBIDDEN", requestId, safe(error))
    case "23505":
      return err("CONFLICT", requestId, safe(error))
    case "22023":
      return err("VALIDATION", requestId, safe(error))
    case "P0002":
      return err("NOT_FOUND", requestId, notFoundMessage ? { message: notFoundMessage } : undefined)
    case "28000":
      return err("UNAUTHENTICATED", requestId)
    case "53400": {
      // The database found the seats full; the entitlements check words it
      // the way the plan page does ("You've used all 5 seats…").
      const worded = await assertWithinLimit({ supabase, workspaceId, requestId, key: "seats.included" }).catch(() => null)
      return worded && !worded.ok && worded.error.code === "LIMIT_REACHED" ? worded : err("LIMIT_REACHED", requestId)
    }
    default:
      return toInternal(error, requestId, context)
  }
}
