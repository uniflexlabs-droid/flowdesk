"use server"

import type { Result } from "@/lib/result"
import { resolvePostAuthPath } from "@/modules/identity/server"
import { deleteWorkspaceSchema } from "@/modules/settings"
import { deleteWorkspace } from "@/modules/settings/server"

import { invalid, settingsManager } from "../_lib/settings-access"

// Settings › Data and privacy (U12d): access (Owner only), Zod, one use case,
// a Result (rule 12). On success it says where to go: the next workspace, or
// onboarding when there's none (PG-02 §4).

export async function deleteWorkspaceAction(handle: string, input: unknown): Promise<Result<{ path: string }>> {
  const access = await settingsManager(handle, { ownerOnly: true })
  if (!access.ok) return access.result
  const parsed = deleteWorkspaceSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)

  const result = await deleteWorkspace(access.ctx, parsed.data)
  if (!result.ok) return result
  const path = await resolvePostAuthPath(access.ctx.supabase, null, { requestId: access.ctx.requestId })
  return { ok: true, data: { path } }
}
