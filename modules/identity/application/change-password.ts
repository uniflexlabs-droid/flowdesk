import "server-only"

import { logAuthIssue } from "@/lib/auth/log"
import { MESSAGES } from "@/lib/auth/schemas"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { verifyMyPassword } from "../data/account"
import { ACCOUNT_MESSAGES, type ChangePassword } from "../schemas"
import { ACCOUNT_ERRORS, trackAccountUpdate, type AccountContext } from "./account-context"

const REAUTH_MESSAGE = "For your security, sign out and back in, then change your password."

/**
 * Changes the password after checking the current one in the database
 * (verify_my_password, 10 tries per 15 minutes: a field error and a limit
 * whatever the project's Auth settings). Then every other session
 * ends, as after a reset; this one stays. Someone who never set a password,
 * or forgot it, uses sendPasswordLink instead.
 */
export async function changePassword(ctx: AccountContext, input: ChangePassword): Promise<Result<void>> {
  const { supabase, requestId } = ctx
  try {
    const verified = await verifyMyPassword(supabase, input.currentPassword)
    if (verified.error) {
      if (verified.error.code === "P0429") return err("RATE_LIMITED", requestId, { message: ACCOUNT_ERRORS.tooManyTries })
      return toInternal(verified.error, requestId, "identity.changePassword.verify")
    }
    if (!verified.data) {
      return err("VALIDATION", requestId, { fieldErrors: { currentPassword: [ACCOUNT_ERRORS.wrongPassword] } })
    }

    // Projects with Auth's "require current password" on (DEV has it) check
    // it again; without it, Auth ignores the field.
    const { error } = await supabase.auth.updateUser({
      password: input.newPassword,
      current_password: input.currentPassword,
    })
    if (error) {
      logAuthIssue("changePassword", error)
      if (error.code === "same_password") {
        return err("VALIDATION", requestId, { fieldErrors: { newPassword: [ACCOUNT_MESSAGES.newPasswordSame] } })
      }
      if (error.code === "weak_password") {
        return err("VALIDATION", requestId, { fieldErrors: { newPassword: [MESSAGES.passwordWeak] } })
      }
      if (error.code === "reauthentication_needed") return err("FORBIDDEN", requestId, { message: REAUTH_MESSAGE })
      return toInternal(error, requestId, "identity.changePassword.update")
    }

    const others = await supabase.auth.signOut({ scope: "others" })
    if (others.error) logAuthIssue("changePassword:signOutOthers", others.error)

    await trackAccountUpdate(ctx, "password")
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "identity.changePassword")
  }
}
