import "server-only"

import { track } from "@/lib/analytics"
import { rateLimit } from "@/lib/rate-limit"
import { ok, toInternal, type Result } from "@/lib/result"

import { changeHandleRpc } from "../data/settings"
import type { HandleInput } from "../schemas"
import { settingsError, type SettingsContext } from "./settings-errors"

/** Every change keeps its old handle for good (ST-04), so changes are few. */
export const HANDLE_CHANGE_LIMIT = { windowSeconds: 86_400, maxHits: 5 } as const

/**
 * Moves the workspace to a new handle; the old one keeps redirecting and no
 * other workspace can take it (ST-04, U12-AC-02). Returns the new handle.
 */
export async function changeHandle(ctx: SettingsContext, input: HandleInput): Promise<Result<{ handle: string }>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const limited = await rateLimit("handle_change", `ws:${workspaceId}`, HANDLE_CHANGE_LIMIT, requestId)
    if (!limited.ok) return limited

    const { data, error } = await changeHandleRpc(supabase, { workspaceId, handle: input.handle, requestId })
    if (error) return settingsError(error, requestId, "settings.changeHandle")

    await track("settings_updated", { workspaceId, userId, requestId, section: "handle" })
    return ok({ handle: data })
  } catch (error) {
    return toInternal(error, requestId, "settings.changeHandle")
  }
}
