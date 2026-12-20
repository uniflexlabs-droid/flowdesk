import "server-only"

import { randomUUID } from "node:crypto"

import { can } from "@/modules/entitlements"
import { loadEntitlements } from "@/modules/entitlements/server"
import { track } from "@/lib/analytics"
import { logger } from "@/lib/logger"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { brandingBucket, readSettingsRow, updateSettingsRow } from "../data/settings"
import { LOGO_TYPES } from "../domain/branding"
import type { BrandColorInput, LogoUploadInput, SaveLogoInput } from "../schemas"
import { BRANDING_NOT_IN_PLAN_MESSAGE, settingsError, type SettingsContext } from "./settings-errors"

// Logo and brand colour (U12). Logos sit in the public `branding` bucket under
// `<workspace_id>/branding/`; only Owner and Admin can write there (storage
// policies). The browser uploads straight to Storage with a signed upload URL,
// so the file never passes through the app server, then saves the path.

const LOGO_NOT_FOUND_MESSAGE = "We couldn't find the uploaded logo. Upload it again."

/** Sets or clears the portal colour. A plan feature (branding.portal, rule 9). */
export async function updateBrandColor(ctx: SettingsContext, input: BrandColorInput): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    if (input.brandColor !== null) {
      const entitlements = await loadEntitlements({ supabase, workspaceId, requestId })
      if (!entitlements.ok) return entitlements
      if (!can(entitlements.data, "branding.portal")) {
        return err("LIMIT_REACHED", requestId, { message: BRANDING_NOT_IN_PLAN_MESSAGE })
      }
    }

    const { data, error } = await updateSettingsRow(supabase, workspaceId, { brand_color: input.brandColor })
    if (error) return settingsError(error, requestId, "settings.updateBrandColor")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    await track("settings_updated", { workspaceId, userId, requestId, section: "branding" })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "settings.updateBrandColor")
  }
}

export type LogoUpload = { path: string; token: string; signedUrl: string }

/**
 * A one-time URL to upload a logo to a fresh path. Storage checks the caller
 * may write to this workspace's folder, so a Member is refused here.
 */
export async function createLogoUpload(ctx: SettingsContext, input: LogoUploadInput): Promise<Result<LogoUpload>> {
  const { supabase, workspaceId, requestId } = ctx
  try {
    const path = `${workspaceId}/branding/${randomUUID()}.${LOGO_TYPES[input.contentType]}`
    const { data, error } = await brandingBucket(supabase).createSignedUploadUrl(path)
    if (error) {
      // Storage answers a refused policy with 400/403; nothing else is expected.
      logger.warn("logo_upload_refused", { requestId, status: error.status, code: error.statusCode })
      return err("FORBIDDEN", requestId)
    }
    return ok({ path: data.path, token: data.token, signedUrl: data.signedUrl })
  } catch (error) {
    return toInternal(error, requestId, "settings.createLogoUpload")
  }
}

/** Uses an uploaded logo and deletes the one it replaces. */
export async function saveLogo(ctx: SettingsContext, input: SaveLogoInput): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    if (!input.path.startsWith(`${workspaceId}/branding/`)) return err("VALIDATION", requestId)

    const exists = await brandingBucket(supabase).exists(input.path)
    if (!exists.data) return err("VALIDATION", requestId, { message: LOGO_NOT_FOUND_MESSAGE })

    const previous = await readSettingsRow(supabase, workspaceId)
    if (previous.error) return settingsError(previous.error, requestId, "settings.saveLogo")

    const { data, error } = await updateSettingsRow(supabase, workspaceId, { logo_path: input.path })
    if (error) return settingsError(error, requestId, "settings.saveLogo")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    const old = previous.data?.logo_path
    if (old && old !== input.path) await deleteLogoFile(ctx, old)

    await track("settings_updated", { workspaceId, userId, requestId, section: "branding" })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "settings.saveLogo")
  }
}

/** Clears the logo and deletes its file. */
export async function removeLogo(ctx: SettingsContext): Promise<Result<void>> {
  const { supabase, userId, workspaceId, requestId } = ctx
  try {
    const previous = await readSettingsRow(supabase, workspaceId)
    if (previous.error) return settingsError(previous.error, requestId, "settings.removeLogo")

    const { data, error } = await updateSettingsRow(supabase, workspaceId, { logo_path: null })
    if (error) return settingsError(error, requestId, "settings.removeLogo")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    const old = previous.data?.logo_path
    if (old) await deleteLogoFile(ctx, old)

    await track("settings_updated", { workspaceId, userId, requestId, section: "branding" })
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "settings.removeLogo")
  }
}

/**
 * The settings row no longer points at the file, so a failed delete only
 * leaves an unused file behind: logged, not returned.
 */
async function deleteLogoFile({ supabase, requestId }: SettingsContext, path: string): Promise<void> {
  const { error } = await brandingBucket(supabase).remove([path])
  if (error) logger.warn("logo_file_not_deleted", { requestId, status: error.status })
}
