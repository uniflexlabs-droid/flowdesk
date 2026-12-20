import { defineStatusMap } from "@/components/flowdesk/status-pill"
import type { Result } from "@/lib/result"

import type { InviteRole, TeamRole } from "../domain/invitations"
import type { InviteMemberInput } from "../schemas"

// Shared by the Settings › Team components (U11b). The page passes its server
// actions in; the components only call them and show the answer.

/** Who is looking at the page. */
export type TeamViewer = { userId: string; role: TeamRole }

export type TeamActions = {
  invite: (input: InviteMemberInput) => Promise<Result<{ resent: boolean }>>
  resend: (input: { invitationId: string }) => Promise<Result<void>>
  /** A new link to copy, no email; the earlier link stops working. */
  copyLink: (input: { invitationId: string }) => Promise<Result<{ link: string }>>
  cancel: (input: { invitationId: string }) => Promise<Result<void>>
  update: (input: { userId: string; role: InviteRole; jobTitle: string | null }) => Promise<Result<void>>
  remove: (input: { userId: string }) => Promise<Result<void>>
  transfer: (input: { userId: string }) => Promise<Result<void>>
}

export const ACCESS_PILLS = defineStatusMap<TeamRole>({
  owner: { tone: "ink", label: "Owner" },
  admin: { tone: "accent", label: "Admin" },
  member: { tone: "neutral", label: "Member" },
})

export const INVITE_PILLS = defineStatusMap<"pending" | "expired">({
  pending: { tone: "info", label: "Pending" },
  expired: { tone: "warn", label: "Expired" },
})

/** PG-02 §5.1: what each access level can do, in one line. */
export const ACCESS_DESCRIPTIONS: Record<InviteRole, string> = {
  member: "Works on the tasks and projects they're assigned to.",
  admin: "Also manages clients, money, approvals and the team.",
}
