"use server"

import type { Result } from "@/lib/result"
import {
  brandColorSchema,
  handleSchema,
  logoUploadSchema,
  saveLogoSchema,
  workspaceSchema,
} from "@/modules/settings"
import {
  changeHandle,
  convertToBusiness,
  createLogoUpload,
  removeLogo,
  saveLogo,
  updateBrandColor,
  updateWorkspace,
  type LogoUpload,
} from "@/modules/settings/server"

import { done, invalid, settingsManager } from "../_lib/settings-access"

// Settings › Workspace (U12b). Each action: access (session, handle, role),
// Zod, one use case, a Result (rule 12). The page binds the handle.

export async function updateWorkspaceAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = workspaceSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await updateWorkspace(access.ctx, parsed.data))
}

export async function changeHandleAction(handle: string, input: unknown): Promise<Result<{ handle: string }>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = handleSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  // No refresh: the browser moves to the new address, which renders fresh.
  return changeHandle(access.ctx, parsed.data)
}

export async function createLogoUploadAction(handle: string, input: unknown): Promise<Result<LogoUpload>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = logoUploadSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return createLogoUpload(access.ctx, parsed.data)
}

export async function saveLogoAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = saveLogoSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await saveLogo(access.ctx, parsed.data))
}

export async function removeLogoAction(handle: string): Promise<Result<void>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  return done(await removeLogo(access.ctx))
}

export async function updateBrandColorAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await settingsManager(handle)
  if (!access.ok) return access.result
  const parsed = brandColorSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await updateBrandColor(access.ctx, parsed.data))
}

export async function convertToBusinessAction(handle: string): Promise<Result<{ trialMoved: boolean }>> {
  const access = await settingsManager(handle, { ownerOnly: true })
  if (!access.ok) return access.result
  return done(await convertToBusiness(access.ctx))
}
