"use server"

import type { Result } from "@/lib/result"
import type { SignedUpload } from "@/lib/signed-upload"
import {
  avatarUploadSchema,
  changeEmailSchema,
  changePasswordSchema,
  profileSchema,
  saveAvatarSchema,
} from "@/modules/identity"
import {
  changeEmail,
  changePassword,
  createAvatarUpload,
  removeAvatar,
  saveAvatar,
  sendPasswordLink,
  signOutOtherDevices,
  unlinkGoogle,
  updateProfile,
} from "@/modules/identity/server"

import { done, invalid, settingsManager } from "../_lib/settings-access"

// Settings › Account (U12e): access (any staff member, acting on their own
// account only), Zod, one use case, a Result (rule 12).

const staff = (handle: string) => settingsManager(handle, { anyStaff: true })

export async function updateProfileAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await updateProfile(access.ctx, parsed.data))
}

export async function createAvatarUploadAction(handle: string, input: unknown): Promise<Result<SignedUpload>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  const parsed = avatarUploadSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return createAvatarUpload(access.ctx, parsed.data)
}

export async function saveAvatarAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  const parsed = saveAvatarSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await saveAvatar(access.ctx, parsed.data))
}

export async function removeAvatarAction(handle: string): Promise<Result<void>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  return done(await removeAvatar(access.ctx))
}

export async function changeEmailAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  const parsed = changeEmailSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  const returnTo = `/w/${encodeURIComponent(handle)}/settings/account`
  return done(await changeEmail(access.ctx, parsed.data, { returnTo }))
}

export async function changePasswordAction(handle: string, input: unknown): Promise<Result<void>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  const parsed = changePasswordSchema.safeParse(input)
  if (!parsed.success) return invalid(parsed.error, access.ctx.requestId)
  return done(await changePassword(access.ctx, parsed.data))
}

export async function sendPasswordLinkAction(handle: string): Promise<Result<{ email: string }>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  return sendPasswordLink(access.ctx)
}

export async function unlinkGoogleAction(handle: string): Promise<Result<void>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  return done(await unlinkGoogle(access.ctx))
}

export async function signOutOtherDevicesAction(handle: string): Promise<Result<void>> {
  const access = await staff(handle)
  if (!access.ok) return access.result
  return signOutOtherDevices(access.ctx)
}
