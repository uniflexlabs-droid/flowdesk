import { Suspense } from "react"
import Link from "next/link"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"

import { EmptyState } from "@/components/flowdesk/empty-state"
import { PageHeader } from "@/components/flowdesk/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { createClient } from "@/lib/server"
import { invitableRoles, type TeamRole } from "@/modules/identity"
import { InviteMemberSheet } from "@/modules/identity/components/invite-member-sheet"
import { PendingInvitesTable } from "@/modules/identity/components/pending-invites-table"
import { SeatNote, seatsText } from "@/modules/identity/components/seat-note"
import { TeamMembersTable } from "@/modules/identity/components/team-members-table"
import type { TeamActions } from "@/modules/identity/components/team-types"
import { loadTeam } from "@/modules/identity/server"

import { loadShell } from "../../_shell/load-shell"
import {
  cancelInviteAction,
  copyInviteLinkAction,
  inviteMemberAction,
  removeMemberAction,
  resendInviteAction,
  transferOwnershipAction,
  updateMemberAction,
} from "./actions"

export const metadata: Metadata = { title: "Team" }

type Props = PageProps<"/w/[handle]/settings/team">

// Settings › Team (U11b, PG-02 §5.1): the team and its seats for every staff
// member (§3.5), invites and member changes for the Owner and Admins. U12 puts
// it in the Settings navigation and links the Freelancer state to the switch.
export default function TeamPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<TeamSkeleton />}>
      <Team params={params} searchParams={searchParams} />
    </Suspense>
  )
}

// loadShell checks the membership on every request (SI-BR-10): anyone else,
// clients included, gets the same 404 as a page that doesn't exist.
async function Team({ params, searchParams }: Props) {
  await connection()
  const { handle } = await params
  const { user, workspace, membership, requestId } = await loadShell(handle)
  if (membership.role === "client") notFound()
  const role: TeamRole = membership.role

  const supabase = await createClient()
  const team = await loadTeam({ supabase, userId: user.userId, workspaceId: workspace.id, requestId })
  if (!team.ok) {
    // Access lost after the shell's check reads as no access (SI-BR-10).
    if (team.error.code === "FORBIDDEN" || team.error.code === "NOT_FOUND") notFound()
    throw new Error(`Team failed (request ${requestId})`)
  }
  const { members, invites, seats } = team.data

  const viewer = { userId: user.userId, role }
  const isBusiness = workspace.kind === "business"
  const canInvite = isBusiness && invitableRoles(role).length > 0
  const seatsFull = seats.limit !== null && seats.used >= seats.limit
  const workspaceHome = `/w/${encodeURIComponent(workspace.handle)}`
  const openInvite = (await searchParams).invite === "1"

  const bind = <A extends unknown[], R>(action: (handle: string, ...args: A) => R) =>
    action.bind(null, workspace.handle) as (...args: A) => R
  const actions: TeamActions = {
    invite: bind(inviteMemberAction),
    resend: bind(resendInviteAction),
    copyLink: bind(copyInviteLinkAction),
    cancel: bind(cancelInviteAction),
    update: bind(updateMemberAction),
    remove: bind(removeMemberAction),
    transfer: bind(transferOwnershipAction),
  }

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Team"
        description={isBusiness ? seatsText(seats) : "Freelancer workspaces have one seat: yours."}
        actions={
          canInvite ? (
            seatsFull && seats.limit !== null ? (
              <SeatNote limit={seats.limit} role={role} planHref={`${workspaceHome}/settings/plan`} />
            ) : (
              <InviteMemberSheet viewer={viewer} invite={actions.invite} defaultOpen={openInvite} />
            )
          ) : null
        }
      />

      {!isBusiness ? (
        // TM-04, SI-AC-12. Only the Owner can switch (ST-05); the setting says so to Admins.
        <EmptyState
          title="Switch to Business to add your team"
          description="Business workspaces can invite teammates, give them access and approve their work."
          action={
            role === "owner" || role === "admin" ? (
              <Button variant="outline" render={<Link href={`${workspaceHome}/settings/workspace#switch-to-business`} />}>
                Switch to Business in Settings
              </Button>
            ) : undefined
          }
        />
      ) : null}

      <TeamMembersTable members={members} viewer={viewer} actions={actions} />

      {canInvite ? <PendingInvitesTable invites={invites} viewer={viewer} actions={actions} /> : null}
    </>
  )
}

function TeamSkeleton() {
  return (
    <div className="grid gap-6" data-testid="team-skeleton">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-40" />
      </div>
      <Skeleton className="h-56 w-full rounded-card" />
    </div>
  )
}
