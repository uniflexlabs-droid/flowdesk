// Which screen /invite/[token] shows (PG-02 §5.3). Pure: the page loads the
// invite preview and the session and passes them in. It only picks a screen;
// accept_invitation decides who may join and with which role (SI-BR-01, SI-BR-07).

import type { WorkspaceRole } from "./landing"

/** What the invite lookup returned (previewInvite), in the fields this needs. */
export type InviteScreenPreview =
  | { state: "pending"; email: string }
  | { state: "accepted" }
  | { state: "unusable" }

export type InviteScreenSession = {
  email: string | null
  /** The signed-in person is already in the invite's workspace. */
  isMemberOfWorkspace: boolean
}

export type InviteScreen =
  /** Unknown, cancelled or expired, never saying which (PG-02 §8). */
  | { screen: "unusable" }
  /** Used already (SI-BR-05), or already a member: on to the landing page. */
  | { screen: "landing" }
  /** Used already and signed out: sign-in (SI-BR-05). */
  | { screen: "sign-in" }
  /** Signed out with a live invite: the ways in, with the invited email locked. */
  | { screen: "signed-out" }
  | { screen: "accept" }
  /** `viaGoogle`: just back from Google with another account (PG-02 §5.3). */
  | { screen: "wrong-account"; viaGoogle: boolean }

export function inviteScreen(
  preview: InviteScreenPreview,
  session: InviteScreenSession | null,
  { viaGoogle = false }: { viaGoogle?: boolean } = {},
): InviteScreen {
  if (preview.state === "unusable") return { screen: "unusable" }
  if (preview.state === "accepted") return session ? { screen: "landing" } : { screen: "sign-in" }
  if (!session) return { screen: "signed-out" }
  if (session.isMemberOfWorkspace) return { screen: "landing" }
  if (session.email && sameEmail(session.email, preview.email)) return { screen: "accept" }
  return { screen: "wrong-account", viaGoogle }
}

function sameEmail(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

/** The Accept button: members join, clients open their project (PG-02 §5.3). */
export function acceptLabel(kind: "member" | "client", workspaceName: string): string {
  return kind === "client" ? "Open my project" : `Join ${workspaceName}`
}

/** "as Member", "as Admin"; clients get portal access, not a staff role. */
export function inviteAccessLabel(kind: "member" | "client", role: WorkspaceRole): string {
  if (kind === "client" || role === "client") return "to their client portal"
  return `as ${role === "admin" ? "Admin" : role === "owner" ? "Owner" : "Member"}`
}

/** The page the invite lives at; sign-in and sign-up come back here. */
export function invitePath(token: string, { viaGoogle = false }: { viaGoogle?: boolean } = {}): string {
  const path = `/invite/${encodeURIComponent(token)}`
  return viaGoogle ? `${path}?via=google` : path
}

const INVITE_PATH = /^\/invite\/([A-Za-z0-9_-]{16,256})(?:[?#].*)?$/

/** The token in a `next` value that points at an invite, or null. */
export function inviteTokenFromPath(path: string | null | undefined): string | null {
  if (!path) return null
  return INVITE_PATH.exec(path.trim())?.[1] ?? null
}
