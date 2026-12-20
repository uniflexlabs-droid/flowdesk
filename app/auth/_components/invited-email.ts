import "server-only"

import { requestIp } from "@/lib/auth/rate-limits"
import { safeNext } from "@/lib/auth/redirect"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { invitePath, inviteTokenFromPath } from "@/modules/identity"
import { previewInvite } from "@/modules/identity/server"

export type InvitedSignIn = {
  /** The invited address, shown locked on the form (PG-02 §5.3). */
  email: string
  /** Google comes back to the invite marked, for the wrong-account wording. */
  googleNext: string
}

/**
 * When sign-in or sign-up continues to a live invite, the email that invite is
 * for. It comes from the database, never from the URL; accept_invitation still
 * checks the account at the end (SI-BR-01). Otherwise undefined.
 */
export async function invitedSignIn(next: string | undefined): Promise<InvitedSignIn | undefined> {
  const token = inviteTokenFromPath(safeNext(next, null))
  if (!token) return undefined
  const preview = await previewInvite(
    { supabase: await createClient(), ip: await requestIp(), requestId: await getRequestId() },
    { token },
  )
  if (!preview.ok || preview.data.state !== "pending") return undefined
  return { email: preview.data.email, googleNext: invitePath(token, { viaGoogle: true }) }
}
