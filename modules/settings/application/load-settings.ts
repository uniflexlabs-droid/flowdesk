import "server-only"

import { can } from "@/modules/entitlements"
import { loadEntitlements } from "@/modules/entitlements/server"
import type { WorkspaceKind } from "@/modules/identity"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { logoPublicUrl, readSettingsRow, readWorkspaceRow, type SettingsRow } from "../data/settings"
import { isBrandColor, type BrandColor } from "../domain/branding"
import { businessDetailsComplete } from "../domain/business"
import { normalizeWorkingDays, toHourMinute, type Weekday } from "../domain/working-hours"
import { settingsError, type SettingsContext } from "./settings-errors"

export type LoadedSettings = {
  workspace: { id: string; name: string; handle: string; kind: WorkspaceKind; timeZone: string }
  business: {
    legalName: string | null
    addressLine1: string | null
    addressLine2: string | null
    city: string | null
    stateCode: string | null
    pinCode: string | null
    gstRegistered: boolean
    gstin: string | null
    pan: string | null
    defaultSacCode: string | null
    defaultGstRateBp: number
    /** "Add business details" on the setup checklist (U12b). */
    complete: boolean
  }
  branding: {
    logoPath: string | null
    logoUrl: string | null
    brandColor: BrandColor | null
    /** branding.portal: the plan includes the portal colour. */
    canBrand: boolean
  }
  workingHours: { days: Weekday[]; startsAt: string; endsAt: string }
}

function toBusiness(row: SettingsRow): LoadedSettings["business"] {
  const business = {
    legalName: row.legal_name,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2,
    city: row.city,
    stateCode: row.state_code,
    pinCode: row.pin_code,
    gstRegistered: row.gst_registered,
    gstin: row.gstin,
    pan: row.pan,
    defaultSacCode: row.default_sac_code,
    defaultGstRateBp: row.default_gst_rate_bp,
  }
  return { ...business, complete: businessDetailsComplete(business) }
}

/**
 * Everything Settings › Workspace and Settings › Business show (U12). Staff
 * can read it (working hours feed task time); the pages themselves are for
 * Owner and Admin (ST-01).
 */
export async function loadSettings(ctx: SettingsContext): Promise<Result<LoadedSettings>> {
  const { supabase, workspaceId, requestId } = ctx
  try {
    const [workspace, settings, entitlements] = await Promise.all([
      readWorkspaceRow(supabase, workspaceId),
      readSettingsRow(supabase, workspaceId),
      loadEntitlements({ supabase, workspaceId, requestId }),
    ])
    if (workspace.error) return settingsError(workspace.error, requestId, "settings.load")
    if (settings.error) return settingsError(settings.error, requestId, "settings.load")
    if (!entitlements.ok) return entitlements
    // Hidden by RLS: not staff of this workspace.
    if (!workspace.data || !settings.data) return err("NOT_FOUND", requestId)

    const row = settings.data
    return ok({
      workspace: {
        id: workspace.data.id,
        name: workspace.data.name,
        handle: workspace.data.handle,
        kind: workspace.data.kind,
        timeZone: workspace.data.time_zone,
      },
      business: toBusiness(row),
      branding: {
        logoPath: row.logo_path,
        logoUrl: row.logo_path ? logoPublicUrl(supabase, row.logo_path) : null,
        brandColor: isBrandColor(row.brand_color) ? row.brand_color : null,
        canBrand: can(entitlements.data, "branding.portal"),
      },
      workingHours: {
        days: normalizeWorkingDays(row.working_days),
        startsAt: toHourMinute(row.work_starts_at),
        endsAt: toHourMinute(row.work_ends_at),
      },
    })
  } catch (error) {
    return toInternal(error, requestId, "settings.load")
  }
}
