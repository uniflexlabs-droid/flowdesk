import "server-only"

import type { SupabaseClient, User } from "@supabase/supabase-js"

import { track } from "@/lib/analytics"
import { isFirstSignIn, signUpMethod, type SignUpMethod } from "@/lib/auth/account-created"
import type { Database } from "@/lib/database.types"
import { getRequestId } from "@/lib/request-id.server"

export type SignInMethod = SignUpMethod

type SignInEvent =
  | { event: "account_created"; method: SignUpMethod }
  | { event: "signed_in"; method: SignInMethod }

/**
 * Which event a sign-in sends: account_created (PG-01 §10) when it is the one
 * that confirmed a new account, else signed_in (PG-02 §10). Never both.
 */
export function signInEvent(
  user: Pick<User, "email_confirmed_at" | "last_sign_in_at" | "user_metadata">,
  method: SignInMethod,
): SignInEvent {
  if (isFirstSignIn(user)) return { event: "account_created", method: signUpMethod(user.user_metadata, method) }
  return { event: "signed_in", method }
}

/**
 * Sends the event for a sign-in that just set a session (password, sign-in
 * link or code, Google). IDs only. Never fails the sign-in: analytics errors
 * are logged by track().
 */
export async function trackSignIn(supabase: SupabaseClient<Database>, method: SignInMethod): Promise<void> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return
  const { event, method: sent } = signInEvent(data.user, method)
  await track(event, { userId: data.user.id, method: sent, requestId: await getRequestId() })
}
