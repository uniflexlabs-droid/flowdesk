import "server-only"

import { randomUUID } from "node:crypto"

import { logger } from "@/lib/logger"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { avatarsBucket, readProfile, updateProfileRow } from "../data/account"
import { AVATAR_TYPES, isOwnAvatarPath } from "../domain/account"
import type { AvatarUploadInput, SaveAvatarInput } from "../schemas"
import { ACCOUNT_ERRORS, trackAccountUpdate, type AccountContext } from "./account-context"

// Profile photo (U12e). Photos sit in the public `avatars` bucket under
// `<user_id>/`; only that person can write there (storage policies). As with
// logos (settings/application/branding.ts), the browser uploads straight to
// Storage through a signed upload URL, then saves the path.

export type AvatarUpload = { path: string; token: string; signedUrl: string }

/** A one-time URL to upload a photo to a fresh path in the caller's folder. */
export async function createAvatarUpload(ctx: AccountContext, input: AvatarUploadInput): Promise<Result<AvatarUpload>> {
  const { supabase, userId, requestId } = ctx
  try {
    const path = `${userId}/${randomUUID()}.${AVATAR_TYPES[input.contentType]}`
    const { data, error } = await avatarsBucket(supabase).createSignedUploadUrl(path)
    if (error) {
      logger.warn("avatar_upload_refused", { requestId, status: error.status, code: error.statusCode })
      return err("FORBIDDEN", requestId)
    }
    return ok({ path: data.path, token: data.token, signedUrl: data.signedUrl })
  } catch (error) {
    return toInternal(error, requestId, "identity.createAvatarUpload")
  }
}

/** Uses an uploaded photo and deletes the one it replaces. */
export async function saveAvatar(ctx: AccountContext, input: SaveAvatarInput): Promise<Result<void>> {
  const { supabase, userId, requestId } = ctx
  try {
    if (!isOwnAvatarPath(input.path, userId)) return err("VALIDATION", requestId)

    const exists = await avatarsBucket(supabase).exists(input.path)
    if (!exists.data) return err("VALIDATION", requestId, { message: ACCOUNT_ERRORS.avatarMissing })

    const previous = await readProfile(supabase, userId)
    if (previous.error) return toInternal(previous.error, requestId, "identity.saveAvatar.read")

    const { data, error } = await updateProfileRow(supabase, userId, { avatar_path: input.path })
    if (error) return toInternal(error, requestId, "identity.saveAvatar")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    const old = previous.data?.avatarPath
    if (old && old !== input.path) await deleteAvatarFile(ctx, old)

    await trackAccountUpdate(ctx, "photo")
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "identity.saveAvatar")
  }
}

/** Clears the photo and deletes its file. */
export async function removeAvatar(ctx: AccountContext): Promise<Result<void>> {
  const { supabase, userId, requestId } = ctx
  try {
    const previous = await readProfile(supabase, userId)
    if (previous.error) return toInternal(previous.error, requestId, "identity.removeAvatar.read")

    const { data, error } = await updateProfileRow(supabase, userId, { avatar_path: null })
    if (error) return toInternal(error, requestId, "identity.removeAvatar")
    if (data.length === 0) return err("FORBIDDEN", requestId)

    const old = previous.data?.avatarPath
    if (old) await deleteAvatarFile(ctx, old)

    await trackAccountUpdate(ctx, "photo")
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "identity.removeAvatar")
  }
}

/** The profile no longer points at the file, so a failed delete is only logged. */
async function deleteAvatarFile({ supabase, requestId }: AccountContext, path: string): Promise<void> {
  const { error } = await avatarsBucket(supabase).remove([path])
  if (error) logger.warn("avatar_file_not_deleted", { requestId, status: error.status })
}
