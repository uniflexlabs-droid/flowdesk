import type { SupabaseClient } from "@supabase/supabase-js"

import { track } from "@/lib/analytics"
import type { Database } from "@/lib/database.types"
import { logger } from "@/lib/logger"
import { readWorkspacePlan } from "@/modules/entitlements/server"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { createWorkspaceRpc, findAnyMembership } from "../data/workspaces"
import { SETUP_MESSAGES, type WorkspaceSetup } from "../schemas"

export type CreateWorkspaceContext = {
  /** The user-scoped client (lib/server.ts): the database acts as this user. */
  supabase: SupabaseClient<Database>
  /** From the verified session, never from the request body (SU-AC-10). */
  userId: string
  requestId: string
}

export type CreateWorkspaceOutput = { workspaceId: string; created: boolean }

/** PG-01 §8: shown when creation fails; the inputs stay in the form. */
export const CREATE_FAILED_MESSAGE = "We couldn't create your workspace. Nothing was saved — try again."

/** Which field a create_workspace argument error (22023) belongs to, by its message. */
function fieldFor(message: string): keyof WorkspaceSetup {
  if (message.startsWith("Team size")) return "teamSizeBand"
  if (message.startsWith("Your name")) return "fullName"
  if (message.startsWith("Workspace kind")) return "kind"
  return "workspaceName"
}

const FIELD_MESSAGES: Record<keyof WorkspaceSetup, string> = {
  fullName: SETUP_MESSAGES.nameLength,
  kind: SETUP_MESSAGES.kindRequired,
  workspaceName: SETUP_MESSAGES.workspaceNameLength,
  teamSizeBand: SETUP_MESSAGES.teamSizeBusinessOnly,
}

/**
 * Creates the caller's workspace and makes them its Owner, together or not at
 * all (SU-BR-04, -05), through create_workspace. A repeat (double click, retry
 * after a lost response, another tab) returns the workspace they already have
 * and sends no second workspace_created (SU-AC-06).
 */
export async function createWorkspace(
  ctx: CreateWorkspaceContext,
  input: WorkspaceSetup,
): Promise<Result<CreateWorkspaceOutput>> {
  const { supabase, userId, requestId } = ctx
  try {
    const existing = await findAnyMembership(supabase, userId)
    if (existing.error) return failed(existing.error, requestId, "identity.createWorkspace.membership")
    if (existing.data) return ok({ workspaceId: existing.data.workspaceId, created: false })

    const created = await createWorkspaceRpc(supabase, input)
    if (created.error) {
      if (created.error.code === "22023") {
        const field = fieldFor(created.error.message)
        return err("VALIDATION", requestId, { fieldErrors: { [field]: [FIELD_MESSAGES[field]] } })
      }
      if (created.error.code === "28000") return err("UNAUTHENTICATED", requestId)
      return failed(created.error, requestId, "identity.createWorkspace.rpc")
    }

    // Only the call that made the workspace gets here with nothing found above.
    // Two calls racing past the check above both land here; create_workspace
    // still makes one workspace, and the duplicate event is analytics only.
    await track("workspace_created", {
      workspaceId: created.data,
      userId,
      requestId,
      kind: input.kind,
      ...(input.teamSizeBand ? { team_size_band: input.teamSizeBand } : {}),
    })
    await trackTrialStarted(supabase, created.data, userId, requestId)
    return ok({ workspaceId: created.data, created: true })
  } catch (error) {
    // Logs it with the request ID; the user sees the PG-01 §8 copy.
    toInternal(error, requestId, "identity.createWorkspace")
    return err("INTERNAL", requestId, { message: CREATE_FAILED_MESSAGE })
  }
}

function failed(error: { code?: string }, requestId: string, context: string) {
  logger.error("unexpected_error", { requestId, context, code: error.code ?? null })
  return err("INTERNAL", requestId, { message: CREATE_FAILED_MESSAGE })
}

/**
 * The trial a new workspace gets from the database trigger (EN-01). Analytics
 * only: a failed read is logged and never fails the creation.
 */
async function trackTrialStarted(
  supabase: CreateWorkspaceContext["supabase"],
  workspaceId: string,
  userId: string,
  requestId: string,
): Promise<void> {
  try {
    const plan = await readWorkspacePlan(supabase, workspaceId)
    if (plan.error || !plan.data || plan.data.status !== "trialing") {
      logger.warn("identity.createWorkspace.trial_not_found", { requestId, workspaceId, code: plan.error?.code ?? null })
      return
    }
    await track("trial_started", {
      workspaceId,
      userId,
      requestId,
      plan: plan.data.planKey,
      trial_ends_at: plan.data.trialEndsAt,
    })
  } catch (error) {
    logger.warn("identity.createWorkspace.trial_not_found", {
      requestId,
      workspaceId,
      errorMessage: error instanceof Error ? error.message : String(error),
    })
  }
}
