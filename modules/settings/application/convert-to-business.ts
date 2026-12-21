import "server-only"

import { track } from "@/lib/analytics"
import { ok, toInternal, type Result } from "@/lib/result"

import { convertToBusinessRpc } from "../data/settings"
import { settingsError, type SettingsContext } from "./settings-errors"

/**
 * Freelancer → Business, one way (ST-05). Owner only. A Freelancer trial moves
 * to the Business trial with the same end date; Free stays Free (founder,
 * 2026-12-20). `trialMoved` says whether the trial plan changed.
 */
export async function convertToBusiness(ctx: SettingsContext): Promise<Result<{ trialMoved: boolean }>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const { data, error } = await convertToBusinessRpc(supabase, workspaceId, requestId)
    if (error) return settingsError(error, requestId, "settings.convertToBusiness")

    await track("workspace_converted", { workspaceId, userId, requestId, trialMoved: data })
    return ok({ trialMoved: data })
  } catch (error) {
    return toInternal(error, requestId, "settings.convertToBusiness")
  }
}
