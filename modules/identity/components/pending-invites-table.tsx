"use client"

import { useState, useTransition } from "react"
import { EllipsisIcon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/flowdesk/confirm-dialog"
import { DateDisplay } from "@/components/flowdesk/date-display"
import { EmptyState } from "@/components/flowdesk/empty-state"
import { StatusPill } from "@/components/flowdesk/status-pill"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/dates"

import { canManageInvite, type InviteRole } from "../domain/invitations"
import { ACCESS_PILLS, INVITE_PILLS, type TeamActions, type TeamViewer } from "./team-types"

// Pending member invites (PG-02 §5.4): resend (SI-BR-03), copy a new link
// (founder, 2026-12-20: the emailed link stops working) and cancel. An Admin
// gets no actions on an Admin invite (TM-01).

export type PendingInviteRow = {
  id: string
  email: string
  name: string | null
  role: InviteRole
  state: "pending" | "expired"
  sentAt: string
  expiresAt: string
}

export function PendingInvitesTable({
  invites,
  viewer,
  actions,
}: {
  invites: readonly PendingInviteRow[]
  viewer: TeamViewer
  actions: Pick<TeamActions, "resend" | "copyLink" | "cancel">
}) {
  return (
    <section aria-labelledby="team-invites-title" className="grid gap-3">
      <h2 id="team-invites-title" className="text-lg leading-6 font-bold tracking-[-0.03em] text-ink">
        Pending invites
      </h2>
      {invites.length === 0 ? (
        <EmptyState title="No pending invites" description="People you invite show here until they join." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invited</TableHead>
              <TableHead>Access</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invites.map((invite) => (
              <TableRow key={invite.id} data-testid="pending-invite-row">
                <TableCell>
                  <span className="grid min-w-0">
                    <span className="truncate font-semibold text-ink">{invite.name ?? invite.email}</span>
                    {invite.name ? (
                      <span className="truncate text-xs leading-4 text-muted-foreground">{invite.email}</span>
                    ) : null}
                  </span>
                </TableCell>
                <TableCell>
                  <StatusPill state={invite.role} map={ACCESS_PILLS} />
                </TableCell>
                <TableCell>
                  <DateDisplay date={new Date(invite.sentAt)} mono />
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap items-center gap-2">
                    <StatusPill state={invite.state} map={INVITE_PILLS} />
                    {invite.state === "pending" ? (
                      <span className="text-xs leading-4 text-muted-foreground">
                        Expires <span className="num">{formatDate(new Date(invite.expiresAt))}</span>
                      </span>
                    ) : null}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  {canManageInvite(viewer.role, invite.role) ? <InviteActions invite={invite} actions={actions} /> : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}

function InviteActions({
  invite,
  actions,
}: {
  invite: PendingInviteRow
  actions: Pick<TeamActions, "resend" | "copyLink" | "cancel">
}) {
  const [pending, startTransition] = useTransition()
  const [cancelOpen, setCancelOpen] = useState(false)
  const label = invite.name ?? invite.email

  function resend() {
    startTransition(async () => {
      const result = await actions.resend({ invitationId: invite.id })
      if (result.ok) toast.success(`Invite sent again to ${invite.email}.`)
      else toast.error(result.error.message)
    })
  }

  function copyLink() {
    startTransition(async () => {
      const result = await actions.copyLink({ invitationId: invite.id })
      if (!result.ok) {
        toast.error(result.error.message)
        return
      }
      try {
        await navigator.clipboard.writeText(result.data.link)
        toast.success("New link copied. The emailed link no longer works.")
      } catch {
        // The link exists now; show it so it can be copied by hand.
        toast.info(`New link: ${result.data.link}`, { duration: 30_000 })
      }
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-busy={pending || undefined} />}
          data-testid="invite-actions"
        >
          <EllipsisIcon strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">Actions for the invite to {label}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuItem onClick={resend} disabled={pending}>
            Resend invite
          </DropdownMenuItem>
          <DropdownMenuItem onClick={copyLink} disabled={pending}>
            Copy new link
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setCancelOpen(true)}>
            Cancel invite
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={`Cancel the invite to ${label}?`}
        description="The link in their email stops working. You can invite them again later."
        confirmLabel="Cancel invite"
        cancelLabel="Keep invite"
        destructive
        onConfirm={async () => {
          const result = await actions.cancel({ invitationId: invite.id })
          if (!result.ok) {
            toast.error(result.error.message)
            throw new Error(result.error.code)
          }
          toast.success("Invite cancelled.")
        }}
      />
    </>
  )
}
