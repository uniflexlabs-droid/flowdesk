import "server-only"

import { logAuthIssue } from "@/lib/auth/log"
import { err, ok, toInternal, type Result } from "@/lib/result"

import { avatarPublicUrl, readProfile } from "../data/account"
import { signInMethodsFrom, type SignInMethods } from "../domain/account"
import type { AccountContext } from "./account-context"

export type Account = {
  fullName: string | null
  avatarUrl: string | null
  email: string | null
  /** The address a change is waiting on, until both links are opened. */
  pendingEmail: string | null
  methods: SignInMethods
}

/** Everything Settings › Account shows, for the signed-in person only. */
export async function loadAccount(ctx: AccountContext): Promise<Result<Account>> {
  const { supabase, userId, requestId } = ctx
  try {
    const [user, profile] = await Promise.all([supabase.auth.getUser(), readProfile(supabase, userId)])
    if (user.error || !user.data.user || user.data.user.id !== userId) {
      if (user.error) logAuthIssue("account:getUser", user.error)
      return err("UNAUTHENTICATED", requestId)
    }
    if (profile.error) return toInternal(profile.error, requestId, "identity.loadAccount.profile")

    const { email, new_email: newEmail, identities } = user.data.user
    const avatarPath = profile.data?.avatarPath ?? null
    return ok({
      fullName: profile.data?.fullName ?? null,
      avatarUrl: avatarPath ? avatarPublicUrl(supabase, avatarPath) : null,
      email: email ?? null,
      pendingEmail: newEmail ?? null,
      methods: signInMethodsFrom(identities ?? []),
    })
  } catch (error) {
    return toInternal(error, requestId, "identity.loadAccount")
  }
}
