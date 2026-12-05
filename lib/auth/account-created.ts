import "server-only"

import type { SupabaseClient, User } from "@supabase/supabase-js"

import { track } from "@/lib/analytics"
import type { Database } from "@/lib/database.types"
import { getRequestId } from "@/lib/request-id.server"

export type SignUpMethod = "password" | "link" | "google"

const METHODS: readonly SignUpMethod[] = ["password", "link", "google"]

/**
 * The method saved on the account when it was created (`signup_method` in user
 * metadata, set by the sign-up actions), else `fallback`. Needed because a new
 * account made from a sign-in link confirms through the same `signup` email as
 * a password account. Analytics only: metadata is user-editable.
 */
export function signUpMethod(metadata: Record<string, unknown> | undefined, fallback: SignUpMethod): SignUpMethod {
  const saved = metadata?.signup_method
  return METHODS.includes(saved as SignUpMethod) ? (saved as SignUpMethod) : fallback
}

/** Seconds between confirming the email and this sign-in, for a brand-new account. */
const FIRST_SIGN_IN_SECONDS = 30

/**
 * True when this sign-in is the one that confirmed the account: the email was
 * confirmed (by the link, the code, or Google) moments before the sign-in.
 * Later sign-ins are long after the confirmation.
 */
export function isFirstSignIn(user: Pick<User, "email_confirmed_at" | "last_sign_in_at">): boolean {
  if (!user.email_confirmed_at || !user.last_sign_in_at) return false
  const confirmed = Date.parse(user.email_confirmed_at)
  const signedIn = Date.parse(user.last_sign_in_at)
  if (Number.isNaN(confirmed) || Number.isNaN(signedIn)) return false
  return Math.abs(signedIn - confirmed) <= FIRST_SIGN_IN_SECONDS * 1000
}

/**
 * Sends account_created (PG-01 §10) after a sign-in that created the account.
 * IDs only. Never fails the sign-in: analytics errors are logged by track().
 */
export async function trackAccountCreated(supabase: SupabaseClient<Database>, fallback: SignUpMethod) {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user || !isFirstSignIn(data.user)) return
  const method = signUpMethod(data.user.user_metadata, fallback)
  await track("account_created", { userId: data.user.id, method, requestId: await getRequestId() })
}
