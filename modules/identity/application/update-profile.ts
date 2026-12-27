import "server-only"

import { err, ok, toInternal, type Result } from "@/lib/result"

import { updateProfileRow } from "../data/account"
import type { Profile } from "../schemas"
import { trackAccountUpdate, type AccountContext } from "./account-context"

/** Your name, as your team and clients see it. */
export async function updateProfile(ctx: AccountContext, input: Profile): Promise<Result<void>> {
  const { supabase, userId, requestId } = ctx
  try {
    const { data, error } = await updateProfileRow(supabase, userId, { full_name: input.fullName })
    if (error) return toInternal(error, requestId, "identity.updateProfile")
    if (data.length === 0) return err("FORBIDDEN", requestId)
    await trackAccountUpdate(ctx, "name")
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "identity.updateProfile")
  }
}
