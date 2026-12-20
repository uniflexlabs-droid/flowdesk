"use client"

import { useTransition } from "react"
import Link from "next/link"
import { CheckIcon, ChevronsUpDownIcon, LogOutIcon, UserPlusIcon } from "lucide-react"
import { cn } from "cn"
import { toast } from "sonner"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Result } from "@/lib/result"

import type { WorkspaceRole } from "../domain/landing"
import { roleLabel } from "../domain/navigation"

// Account menu with the workspace switcher (PG-02 §6, DESIGN.md 3 item 6):
// who is signed in, every workspace they belong to (client memberships marked),
// and Log out. "New workspace" and "Add account" are hidden in the MVP.
// "Invite members" shows for the Owner and Admins of a Business workspace
// (U11); Settings joins when U12 builds it.

export type MenuWorkspace = { handle: string; name: string; role: WorkspaceRole }

export type AccountMenuProps = {
  current: MenuWorkspace
  workspaces: readonly MenuWorkspace[]
  fullName: string | null
  email: string | null
  switchWorkspace: (input: { handle: string }) => Promise<Result<never>>
  signOut: () => Promise<void>
  /** Settings › Team with the invite sheet open; absent when this person can't invite here. */
  inviteHref?: string | null
  /** Closes the mobile navigation sheet when a menu link navigates. */
  onNavigate?: () => void
}

function initial(name: string): string {
  return (name.trim()[0] ?? "?").toUpperCase()
}

/** "Owner", "Admin", "Member"; a client membership reads as the studio's portal. */
function membershipLabel(role: WorkspaceRole): string {
  return role === "client" ? "Client portal" : roleLabel(role)
}

function WorkspaceMark({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-7.5 shrink-0 place-items-center rounded-input bg-lilac text-sm font-bold text-ink",
        className,
      )}
    >
      {initial(name)}
    </span>
  )
}

export function AccountMenu({
  current,
  workspaces,
  fullName,
  email,
  switchWorkspace,
  signOut,
  inviteHref,
  onNavigate,
}: AccountMenuProps) {
  const [pending, startTransition] = useTransition()

  function open(handle: string) {
    if (handle === current.handle) return
    startTransition(async () => {
      // On success the action redirects; only a failure comes back.
      const result = await switchWorkspace({ handle })
      if (!result.ok) toast.error(result.error.message)
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-busy={pending || undefined}
        className="flex w-full min-w-0 items-center gap-2.5 rounded-row px-2 py-1.5 text-left text-ink transition-colors duration-350 ease-flow hover:bg-surface-2 data-popup-open:bg-surface-2"
      >
        <span className="sr-only">Account and workspaces: </span>
        <WorkspaceMark name={current.name} />
        <span className="grid min-w-0 flex-1">
          <span className="truncate text-sm leading-5 font-semibold">{current.name}</span>
          <span className="truncate text-xs leading-4 text-muted-foreground">{membershipLabel(current.role)}</span>
        </span>
        <ChevronsUpDownIcon strokeWidth={1.8} aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-(--anchor-width) min-w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="grid gap-0.5 tracking-normal normal-case">
            {fullName ? <span className="truncate text-sm leading-5 font-semibold text-ink">{fullName}</span> : null}
            {email ? <span className="truncate text-xs leading-4 text-muted-foreground">{email}</span> : null}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
          {workspaces.map((workspace) => {
            const isCurrent = workspace.handle === current.handle
            return (
              <DropdownMenuItem
                key={workspace.handle}
                onClick={() => open(workspace.handle)}
                disabled={pending && !isCurrent}
                aria-current={isCurrent ? "true" : undefined}
                data-testid="workspace-option"
              >
                <WorkspaceMark name={workspace.name} className="size-6.5 text-xs" />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate font-semibold text-ink">{workspace.name}</span>
                  <span className="truncate text-xs leading-4 text-muted-foreground">
                    {membershipLabel(workspace.role)}
                  </span>
                </span>
                {isCurrent ? (
                  <>
                    <CheckIcon strokeWidth={1.8} aria-hidden="true" className="size-4 shrink-0" />
                    <span className="sr-only">(current)</span>
                  </>
                ) : null}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {inviteHref ? (
          <DropdownMenuItem render={<Link href={inviteHref} />} onClick={onNavigate}>
            <UserPlusIcon strokeWidth={1.8} aria-hidden="true" />
            Invite members
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onClick={() => startTransition(() => signOut())}>
          <LogOutIcon strokeWidth={1.8} aria-hidden="true" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
