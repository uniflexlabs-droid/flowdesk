import "server-only"

import { siteUrl } from "@/lib/auth/site-url"
import { formatDate } from "@/lib/dates"
import { sendEmail } from "@/lib/email"

import type { InviteRole } from "../domain/invitations"

/** The link in the email and the copied link: /invite/<token> on this site. */
export function inviteUrl(token: string): string {
  return siteUrl(`/invite/${encodeURIComponent(token)}`)
}

/**
 * Queues the member invite email. One key per invite and send (the expiry
 * moves on every send), so a retried request never sends twice and a resend
 * always does. The key holds IDs only, never the token or the address.
 */
export async function queueInviteEmail(input: {
  invitationId: string
  to: string
  token: string
  role: InviteRole
  workspaceName: string
  inviterName: string | null
  expiresAt: string
}): Promise<void> {
  await sendEmail({
    template: "member-invite",
    to: input.to,
    fromName: input.workspaceName,
    props: {
      workspaceName: input.workspaceName,
      inviterName: input.inviterName?.trim() || null,
      access: input.role === "admin" ? "Admin" : "Member",
      inviteUrl: inviteUrl(input.token),
      expiresOn: formatDate(new Date(input.expiresAt)),
    },
    idempotencyKey: `member-invite:${input.invitationId}:${new Date(input.expiresAt).getTime()}`,
  })
}
