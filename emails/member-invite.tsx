import { z } from "zod"

import { APP_NAME } from "@/lib/brand"

import { EmailButton, EmailLayout, EmailText } from "./layout"

// Sent when an Owner or Admin invites a team member, and on every resend
// (U11, PG-02 §5.1, §5.4). The link carries the raw token; nothing else does.

export const memberInviteProps = z.object({
  workspaceName: z.string().trim().min(1).max(80),
  /** The inviter's name; null when their profile has none. */
  inviterName: z.string().trim().min(1).max(200).nullable(),
  access: z.enum(["Admin", "Member"]),
  inviteUrl: z.url(),
  /** Already formatted, e.g. "27 Dec 2026". */
  expiresOn: z.string().trim().min(1).max(40),
})

export type MemberInviteProps = z.infer<typeof memberInviteProps>

// "Priya invited you to Meraki Studio", or without a name "You're invited to Meraki Studio".
const invitedLine = ({ inviterName, workspaceName }: MemberInviteProps) =>
  inviterName ? `${inviterName} invited you to ${workspaceName}` : `You're invited to ${workspaceName}`

export function MemberInviteEmail(props: MemberInviteProps) {
  const { workspaceName, access, inviteUrl, expiresOn } = props
  return (
    <EmailLayout preview={invitedLine(props)} studioName={workspaceName}>
      <EmailText>{`${invitedLine(props)} on ${APP_NAME}.`}</EmailText>
      <EmailText>{`You'll join as ${access === "Admin" ? "an Admin" : "a Member"}.`}</EmailText>
      <EmailButton href={inviteUrl}>{`Join ${workspaceName}`}</EmailButton>
      <EmailText>{`This invite expires on ${expiresOn}. It only works for the email address it was sent to.`}</EmailText>
    </EmailLayout>
  )
}

export const memberInviteSubject = invitedLine
