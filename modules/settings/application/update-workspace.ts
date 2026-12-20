import "server-only"

import { track } from "@/lib/analytics"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { updateSettingsRow, updateWorkspaceRpc } from "../data/settings"
import type { WorkspaceSettings } from "../schemas"
import { settingsError, type SettingsContext } from "./settings-errors"

/**
 * Settings › Workspace: name, time zone and working hours (U12, ST-01). The
 * name and time zone live on the workspace row (a trusted function); working
 * hours on its settings row (RLS). Owner and Admin only; the database refuses
 * anyone else.
 */
export async function updateWorkspace(ctx: SettingsContext, input: WorkspaceSettings): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const workspace = await updateWorkspaceRpc(supabase, { workspaceId, name: input.name, timeZone: input.timeZone })
    if (workspace.error) return settingsError(workspace.error, requestId, "settings.updateWorkspace")

    const hours = await updateSettingsRow(supabase, workspaceId, {
      working_days: input.workingDays,
      work_starts_at: input.workStartsAt,
      work_ends_at: input.workEndsAt,
    })
    if (hours.error) return settingsError(hours.error, requestId, "settings.updateWorkspace")
    if (hours.data.length === 0) return err("FORBIDDEN", requestId)

    await track("settings_updated", { workspaceId, userId, requestId, section: "workspace" })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "settings.updateWorkspace")
  }
}
