import "server-only"

import { logAuthIssue } from "@/lib/auth/log"
import { allowAuthRequest } from "@/lib/auth/rate-limits"
import { siteUrl } from "@/lib/auth/site-url"
import { err, ok, toInternal, type Result } from "@/lib/result"

import type { AccountContext } from "./account-context"

const SEND_FAILED = "We couldn't send the link. Try again in a few minutes."

/**
 * Emails the signed-in person a link to set a new password: the reset flow
 * (/auth/confirm → /auth/update-password), for an account made with an email
 * link or Google, or a forgotten password. Only to the account's own email.
 */
export async function sendPasswordLink(ctx: AccountContext): Promise<Result<{ email: string }>> {
  const { supabase, requestId } = ctx
  try {
    const { data, error: userError } = await supabase.auth.getUser()
    const email = data.user?.email
    if (userError || !email) return err("UNAUTHENTICATED", requestId)

    if (!(await allowAuthRequest("send", email))) {
      logAuthIssue("sendPasswordLink:rate-limited", { code: "app_rate_limited" }, email)
      return err("RATE_LIMITED", requestId, { message: SEND_FAILED })
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: siteUrl("/auth/confirm", { next: "/auth/update-password" }),
    })
    if (error) {
      logAuthIssue("sendPasswordLink", error, email)
      if (error.status === 429) return err("RATE_LIMITED", requestId, { message: SEND_FAILED })
      return err("EXTERNAL", requestId, { message: SEND_FAILED })
    }
    return ok({ email })
  } catch (error) {
    return toInternal(error, requestId, "identity.sendPasswordLink")
  }
}
