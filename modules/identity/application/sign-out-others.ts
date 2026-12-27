import "server-only"

import { logAuthIssue } from "@/lib/auth/log"
import { ok, toInternal, type Result } from "@/lib/result"

import { trackAccountUpdate, type AccountContext } from "./account-context"

/** Ends every session but this one (PG-02 SI-BR-09). */
export async function signOutOtherDevices(ctx: AccountContext): Promise<Result<void>> {
  const { supabase, requestId } = ctx
  try {
    const { error } = await supabase.auth.signOut({ scope: "others" })
    if (error) {
      logAuthIssue("signOutOthers", error)
      return toInternal(error, requestId, "identity.signOutOtherDevices")
    }
    await trackAccountUpdate(ctx, "sessions")
    return ok()
  } catch (error) {
    return toInternal(error, requestId, "identity.signOutOtherDevices")
  }
}
