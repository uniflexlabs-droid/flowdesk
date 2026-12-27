import "server-only"

import { track } from "@/lib/analytics"
import { err, ok, toInternal, type Result } from "@/lib/result"

import type { DeleteWorkspaceInput } from "../schemas"
import { deleteWorkspaceRpc } from "../data/settings"
import { DELETE_NAME_MISMATCH_MESSAGE, settingsError, type SettingsContext } from "./settings-errors"

/**
 * Deletes the workspace (mvp-plan U12 Danger zone, U12-AC-05). Owner only; the
 * database checks the role and the typed name, ends every membership and
 * pending invite, and marks the workspace for the purge in 30 days.
 */
export async function deleteWorkspace(ctx: SettingsContext, input: DeleteWorkspaceInput): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const kind = await supabase.from("workspaces").select("kind").eq("id", workspaceId).maybeSingle()

    const { error } = await deleteWorkspaceRpc(supabase, workspaceId, input.confirmName, requestId)
    if (error) {
      if (error.code === "22023") {
        return err("VALIDATION", requestId, { fieldErrors: { confirmName: [DELETE_NAME_MISMATCH_MESSAGE] } })
      }
      return settingsError(error, requestId, "settings.deleteWorkspace")
    }

    await track("workspace_deleted", { workspaceId, userId, requestId, kind: kind.data?.kind ?? null })
    return ok(undefined)
  } catch (error) {
    return toInternal(error, requestId, "settings.deleteWorkspace")
  }
}
