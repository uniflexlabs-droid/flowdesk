import "server-only"

import { track } from "@/lib/analytics"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { updateSettingsRow } from "../data/settings"
import type { BusinessSettings } from "../schemas"
import { settingsError, type SettingsContext } from "./settings-errors"

/**
 * Settings › Business and tax (U12): legal name, address, GST registration,
 * GSTIN, PAN, default SAC and GST rate. The GSTIN must match the state
 * (ST-02); the schema says so in words and the database refuses it anyway.
 */
export async function updateBusiness(ctx: SettingsContext, input: BusinessSettings): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const { data, error } = await updateSettingsRow(supabase, workspaceId, {
      legal_name: input.legalName,
      address_line1: input.addressLine1,
      address_line2: input.addressLine2,
      city: input.city,
      state_code: input.stateCode,
      pin_code: input.pinCode,
      gst_registered: input.gstRegistered,
      gstin: input.gstin,
      pan: input.pan,
      default_sac_code: input.defaultSacCode,
      default_gst_rate_bp: input.defaultGstRateBp,
    })
    if (error) return settingsError(error, requestId, "settings.updateBusiness")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    await track("settings_updated", { workspaceId, userId, requestId, section: "business" })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "settings.updateBusiness")
  }
}
