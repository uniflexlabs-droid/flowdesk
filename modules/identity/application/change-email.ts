import "server-only"

import { logAuthIssue } from "@/lib/auth/log"
import { allowAuthRequest } from "@/lib/auth/rate-limits"
import { siteUrl } from "@/lib/auth/site-url"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { ACCOUNT_MESSAGES, type ChangeEmail } from "../schemas"
import { trackAccountUpdate, type AccountContext } from "./account-context"

const SEND_FAILED = "We couldn't send the confirmation emails. Try again in a few minutes."

/**
 * Starts an email change. Auth emails both addresses (double_confirm_changes);
 * the change happens once both links are opened (/auth/confirm). An address
 * that already has an account gets the same answer as any other, so the form
 * never reveals which emails are taken (PG-01 §9).
 */
export async function changeEmail(
  ctx: AccountContext,
  input: ChangeEmail,
  { returnTo }: { returnTo: string },
): Promise<Result<void>> {
  const { supabase, requestId } = ctx
  try {
    const { data: current } = await supabase.auth.getUser()
    const currentEmail = current.user?.email
    if (currentEmail && input.email === currentEmail.trim().toLowerCase()) {
      return err("VALIDATION", requestId, { fieldErrors: { email: [ACCOUNT_MESSAGES.sameEmail] } })
    }
    // The same send limit as every other auth email, keyed by the new address.
    if (!(await allowAuthRequest("send", input.email))) {
      logAuthIssue("changeEmail:rate-limited", { code: "app_rate_limited" }, input.email)
      return err("RATE_LIMITED", requestId, { message: SEND_FAILED })
    }

    const { error } = await supabase.auth.updateUser(
      { email: input.email },
      { emailRedirectTo: siteUrl("/auth/confirm", { next: returnTo }) },
    )
    if (error) {
      logAuthIssue("changeEmail", error, input.email)
      if (error.code === "email_exists" || error.code === "user_already_exists") {
        // Neutral: nothing is sent, but the page says the same as on success.
        return ok()
      }
      if (error.status === 429 || error.code === "over_email_send_rate_limit") {
        return err("RATE_LIMITED", requestId, { message: SEND_FAILED })
      }
      return err("EXTERNAL", requestId, { message: SEND_FAILED })
    }

    await trackAccountUpdate(ctx, "email")
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "identity.changeEmail")
  }
}
