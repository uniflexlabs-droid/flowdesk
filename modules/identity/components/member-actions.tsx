"use client"

import { useId, useState, useTransition } from "react"
import { EllipsisIcon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/flowdesk/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Result } from "@/lib/result"

import { canManageMember, type InviteRole } from "../domain/invitations"
import { TEAM_MESSAGES } from "../schemas"
import type { TeamActions, TeamViewer } from "./team-types"

// One member row's menu (TM-01, TM-02). It lists only what canManageMember
// allows; the database checks again on every action.

export type MemberRow = {
  userId: string
  name: string | null
  email: string
  jobTitle: string | null
  role: "owner" | "admin" | "member"
}

type Dialogs = "edit" | "remove" | "make-owner" | null

/** Runs an action and reports a failure as a toast; ConfirmDialog stays open on throw. */
async function run<T>(action: Promise<Result<T>>, success: string): Promise<void> {
  const result = await action
  if (!result.ok) {
    toast.error(result.error.message)
    throw new Error(result.error.code)
  }
  toast.success(success)
}

export function MemberActions({
  member,
  viewer,
  actions,
}: {
  member: MemberRow
  viewer: TeamViewer
  actions: Pick<TeamActions, "update" | "remove" | "transfer">
}) {
  const [dialog, setDialog] = useState<Dialogs>(null)
  const [pending, startTransition] = useTransition()
  const allowed = (action: "edit" | "change-access" | "remove" | "make-owner") =>
    canManageMember(viewer, member, action)

  const canEdit = allowed("edit")
  const canChangeAccess = allowed("change-access")
  const canRemove = allowed("remove")
  const canMakeOwner = allowed("make-owner")
  if (!canEdit && !canChangeAccess && !canRemove && !canMakeOwner) return null

  const label = member.name ?? member.email
  const otherRole: InviteRole = member.role === "admin" ? "member" : "admin"

  function changeAccess() {
    startTransition(async () => {
      await run(
        actions.update({ userId: member.userId, role: otherRole, jobTitle: member.jobTitle }),
        otherRole === "admin" ? `${label} is now an Admin.` : `${label} is now a Member.`,
      ).catch(() => undefined)
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-busy={pending || undefined} />}
          data-testid="member-actions"
        >
          <EllipsisIcon strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">Actions for {label}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {canEdit ? <DropdownMenuItem onClick={() => setDialog("edit")}>Edit job title</DropdownMenuItem> : null}
          {canChangeAccess ? (
            <DropdownMenuItem onClick={changeAccess} disabled={pending}>
              {otherRole === "admin" ? "Make Admin" : "Make Member"}
            </DropdownMenuItem>
          ) : null}
          {canMakeOwner ? <DropdownMenuItem onClick={() => setDialog("make-owner")}>Make owner</DropdownMenuItem> : null}
          {canRemove ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setDialog("remove")}>
                Remove from team
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      {canEdit ? (
        <EditJobTitleDialog
          open={dialog === "edit"}
          onOpenChange={(open) => setDialog(open ? "edit" : null)}
          member={member}
          save={(jobTitle) =>
            run(
              actions.update({ userId: member.userId, role: member.role === "admin" ? "admin" : "member", jobTitle }),
              "Job title saved.",
            )
          }
        />
      ) : null}

      {canRemove ? (
        <ConfirmDialog
          open={dialog === "remove"}
          onOpenChange={(open) => setDialog(open ? "remove" : null)}
          title={`Remove ${label}?`}
          description="They lose access to this workspace straight away. Their past work stays."
          confirmLabel="Remove"
          destructive
          onConfirm={() => run(actions.remove({ userId: member.userId }), `${label} was removed.`)}
        />
      ) : null}

      {canMakeOwner ? (
        <ConfirmDialog
          open={dialog === "make-owner"}
          onOpenChange={(open) => setDialog(open ? "make-owner" : null)}
          title={`Make ${label} the owner?`}
          description="They get full control of this workspace, including billing and deleting it. You become an Admin. Only the new owner can undo this."
          confirmLabel="Make owner"
          confirmText={label}
          destructive
          onConfirm={() => run(actions.transfer({ userId: member.userId }), `${label} is now the owner.`)}
        />
      ) : null}
    </>
  )
}

function EditJobTitleDialog({
  open,
  onOpenChange,
  member,
  save,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: MemberRow
  save: (jobTitle: string | null) => Promise<void>
}) {
  const id = useId()
  const [value, setValue] = useState(member.jobTitle ?? "")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = value.trim()
    if (trimmed.length > 80) {
      setError(TEAM_MESSAGES.jobTitleLength)
      return
    }
    setBusy(true)
    try {
      await save(trimmed || null)
      onOpenChange(false)
    } catch {
      // The toast already says what went wrong; stay open to retry.
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return
        if (next) {
          setValue(member.jobTitle ?? "")
          setError(null)
        }
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit job title</DialogTitle>
          <DialogDescription>Shown on {member.name ?? member.email}&apos;s profile. It doesn&apos;t change their access.</DialogDescription>
        </DialogHeader>
        <form id={`${id}-form`} noValidate onSubmit={submit} className="grid gap-2">
          <Label htmlFor={id}>Job title</Label>
          <Input
            id={id}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Designer"
            readOnly={busy}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
          {error ? (
            <p id={`${id}-error`} className="text-xs leading-4 text-bad-ink">
              {error}
            </p>
          ) : null}
        </form>
        <DialogFooter>
          <Button variant="ghost" type="button" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} loading={busy}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
