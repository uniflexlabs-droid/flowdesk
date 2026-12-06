// Where a person lands after sign-in (PG-02 §4). Pure: the caller loads the
// memberships and passes `next` through safeNext (lib/auth/redirect) first.

export type WorkspaceRole = "owner" | "admin" | "member" | "client"

export type LandingMembership = {
  workspaceId: string
  handle: string
  role: WorkspaceRole
  /** When the membership was created (ISO timestamp); the earliest is "first". */
  joinedAt: string
}

export type LandingInput = {
  /** Token from an invite link, if the person arrived through one. */
  inviteToken?: string | null
  /** The deep link, already accepted by safeNext; null when absent or refused. */
  next?: string | null
  memberships: readonly LandingMembership[]
  lastWorkspaceId?: string | null
  /**
   * The person has been in a workspace before (their profile remembers one), so
   * having none now means they were removed, not that they are new (SI-BR-11).
   */
  hadWorkspace?: boolean
}

export type Landing = { path: string; notice?: "no-access" }

export const ONBOARDING_PATH = "/onboarding"
export const NO_WORKSPACE_PATH = "/no-workspace"

/** A workspace's landing page for a role (PG-02 §4, role table). */
export function workspaceLandingPath(handle: string, role: WorkspaceRole): string {
  const base = `/w/${encodeURIComponent(handle)}`
  // Member lands on My work once U18 builds it; until then, Dashboard.
  return role === "client" ? `${base}/portal` : `${base}/dashboard`
}

export function resolveLanding(input: LandingInput): Landing {
  const token = input.inviteToken?.trim()
  if (token) return { path: `/invite/${encodeURIComponent(token)}` }

  const usual = usualLanding(input)
  const next = input.next?.trim()
  if (!next) return { path: usual }
  return canOpen(next, input.memberships) ? { path: next } : { path: usual, notice: "no-access" }
}

function usualLanding({ memberships, lastWorkspaceId, hadWorkspace }: LandingInput): string {
  const chosen =
    memberships.find((m) => m.workspaceId === lastWorkspaceId) ??
    memberships.find((m) => m.role === "owner") ??
    [...memberships].sort(byJoinOrder)[0]
  if (chosen) return workspaceLandingPath(chosen.handle, chosen.role)
  return hadWorkspace ? NO_WORKSPACE_PATH : ONBOARDING_PATH
}

function byJoinOrder(a: LandingMembership, b: LandingMembership): number {
  if (a.joinedAt !== b.joinedAt) return a.joinedAt < b.joinedAt ? -1 : 1
  return a.workspaceId < b.workspaceId ? -1 : a.workspaceId > b.workspaceId ? 1 : 0
}

const WORKSPACE_PATH = /^\/w\/([^/?#]+)(\/[^?#]*)?/

/**
 * Paths outside /w/ are open to any signed-in person (their own pages check
 * themselves). Inside /w/<handle>/ the person needs a membership there: the
 * portal for clients, everything else for staff. The workspace root is open to
 * both; it sends each role on to its own page.
 */
function canOpen(path: string, memberships: readonly LandingMembership[]): boolean {
  const match = WORKSPACE_PATH.exec(path)
  if (!match) return true

  let handle: string
  try {
    handle = decodeURIComponent(match[1] ?? "").toLowerCase()
  } catch {
    return false
  }
  const membership = memberships.find((m) => m.handle.toLowerCase() === handle)
  if (!membership) return false

  const rest = match[2] ?? ""
  if (rest === "" || rest === "/") return true
  const inPortal = rest === "/portal" || rest.startsWith("/portal/")
  return membership.role === "client" ? inPortal : !inPortal
}
