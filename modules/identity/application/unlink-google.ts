import "server-only"

import { logAuthIssue } from "@/lib/auth/log"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { ACCOUNT_ERRORS, trackAccountUpdate, type AccountContext } from "./account-context"

/**
 * Unlinks Google. Auth won't remove an account's last identity; an account
 * made with Google alone has no email identity, so it sets a password first.
 */
export async function unlinkGoogle(ctx: AccountContext): Promise<Result<void>> {
  const { supabase, requestId } = ctx
  try {
    const { data, error } = await supabase.auth.getUserIdentities()
    if (error) {
      logAuthIssue("unlinkGoogle:identities", error)
      return err("UNAUTHENTICATED", requestId)
    }
    const google = data.identities.find((identity) => identity.provider === "google")
    if (!google) return err("NOT_FOUND", requestId, { message: "Google isn't linked to your account." })
    if (data.identities.length < 2) return err("CONFLICT", requestId, { message: ACCOUNT_ERRORS.onlySignIn })

    const unlinked = await supabase.auth.unlinkIdentity(google)
    if (unlinked.error) {
      logAuthIssue("unlinkGoogle", unlinked.error)
      if (unlinked.error.code === "single_identity_not_deletable") {
        return err("CONFLICT", requestId, { message: ACCOUNT_ERRORS.onlySignIn })
      }
      return toInternal(unlinked.error, requestId, "identity.unlinkGoogle")
    }

    await trackAccountUpdate(ctx, "google")
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "identity.unlinkGoogle")
  }
}
