import "server-only"

import { track } from "@/lib/analytics"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { updateSettingsRow } from "../data/settings"
import type { PortalDefaults } from "../schemas"
import { settingsError, type SettingsContext } from "./settings-errors"

/**
 * Settings › Client portal (U12c): what a new client's portal shows. U13
 * copies these to each client, so existing clients don't change. Client-facing,
 * so never gated by the plan (PR-BR-05).
 */
export async function updatePortalDefaults(ctx: SettingsContext, input: PortalDefaults): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const { data, error } = await updateSettingsRow(supabase, workspaceId, {
      portal_show_invoices: input.showInvoices,
      portal_show_progress: input.showProgress,
      portal_allow_messages: input.allowMessages,
    })
    if (error) return settingsError(error, requestId, "settings.updatePortalDefaults")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    await track("settings_updated", { workspaceId, userId, requestId, section: "portal" })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "settings.updatePortalDefaults")
  }
}
