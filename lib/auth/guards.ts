import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"

import type { Database } from "@/lib/database.types"
import { createClient } from "@/lib/server"

import { movedHandlePath, PATH_HEADER } from "./handle-path"

// Server-side guards for studio and portal pages and actions (mvp-plan §2.6).
// They use the user-scoped client, so the database policies decide what is
// visible; membership is read on every call, never cached in the session
// (SI-BR-10). Anyone without access gets a 404 that says nothing about whether
// the workspace exists (SI-AC-10).

type Client = SupabaseClient<Database>
type Role = Database["public"]["Enums"]["workspace_role"]
type Kind = Database["public"]["Enums"]["workspace_kind"]

export type SessionUser = { userId: string; email: string | null }

export type WorkspaceAccess = {
  workspace: { id: string; handle: string; name: string; kind: Kind }
  membership: { role: Role; clientId: string | null; jobTitle: string | null }
}

export type MembershipLookup =
  | ({ status: "member" } & WorkspaceAccess)
  /** The handle is a past one of a workspace the caller belongs to. */
  | { status: "moved"; handle: string }
  | { status: "none" }

const NONE: MembershipLookup = { status: "none" }

// Same shape as the workspaces.handle check; anything else can't exist.
const HANDLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function lookupFailed(step: string, error: { code?: string }): Error {
  return new Error(`Membership lookup failed at ${step}: ${error.code ?? "unknown"}`)
}

/**
 * The caller's membership in the workspace at `handle`, or where that handle
 * moved to. Plain function over a client so it can be tested against DEV;
 * the guards below add the redirects.
 */
export async function loadMembership(supabase: Client, userId: string, handle: string): Promise<MembershipLookup> {
  const wanted = handle.trim().toLowerCase()
  if (wanted.length < 3 || wanted.length > 40 || !HANDLE.test(wanted)) return NONE

  const workspace = await supabase
    .from("workspaces")
    .select("id, handle, name, kind")
    .eq("handle", wanted)
    .is("deleted_at", null)
    .maybeSingle()
  if (workspace.error) throw lookupFailed("workspace", workspace.error)

  if (!workspace.data) {
    // Members only can read a workspace's past handles, so a hit means access.
    const past = await supabase
      .from("workspace_handle_history")
      .select("workspace_id")
      .eq("handle", wanted)
      .maybeSingle()
    if (past.error) throw lookupFailed("handle history", past.error)
    if (!past.data) return NONE

    const current = await supabase
      .from("workspaces")
      .select("handle")
      .eq("id", past.data.workspace_id)
      .is("deleted_at", null)
      .maybeSingle()
    if (current.error) throw lookupFailed("current handle", current.error)
    return current.data ? { status: "moved", handle: current.data.handle } : NONE
  }

  const membership = await supabase
    .from("workspace_members")
    .select("role, client_id, job_title")
    .eq("workspace_id", workspace.data.id)
    .eq("user_id", userId)
    .maybeSingle()
  if (membership.error) throw lookupFailed("membership", membership.error)
  if (!membership.data) return NONE

  return {
    status: "member",
    workspace: workspace.data,
    membership: {
      role: membership.data.role,
      clientId: membership.data.client_id,
      jobTitle: membership.data.job_title,
    },
  }
}

/** The signed-in user, or a redirect to sign-in that returns to `returnTo`. */
export async function requireUser(returnTo?: string): Promise<SessionUser> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) {
    redirect(returnTo ? `/auth/login?next=${encodeURIComponent(returnTo)}` : "/auth/login")
  }
  return { userId: claims.sub, email: typeof claims.email === "string" ? claims.email : null }
}

/** Any role's access to the workspace at `handle`; the workspace root uses it. */
export async function requireAccess(handle: string): Promise<{ user: SessionUser } & WorkspaceAccess> {
  const workspaceRoot = `/w/${encodeURIComponent(handle)}`
  const user = await requireUser(workspaceRoot)
  const lookup = await loadMembership(await createClient(), user.userId, handle)
  // An old handle: the same page under the new one (U12-AC-02). The workspace
  // root then sends each role to its own page (U09).
  if (lookup.status === "moved") {
    const path = (await headers()).get(PATH_HEADER)
    redirect(movedHandlePath(path, handle, lookup.handle))
  }
  if (lookup.status === "none") notFound()
  return { user, workspace: lookup.workspace, membership: lookup.membership }
}

/**
 * Staff access to a studio page or action. `roles` narrows it further (e.g.
 * Owner and Admin only). Clients never pass.
 */
export async function requireMember(
  handle: string,
  { roles }: { roles?: readonly Exclude<Role, "client">[] } = {},
): Promise<{ user: SessionUser } & WorkspaceAccess> {
  const access = await requireAccess(handle)
  const { role } = access.membership
  if (role === "client" || (roles && !roles.includes(role))) notFound()
  return access
}

/** Client access to a portal page or action. */
export async function requireClient(
  handle: string,
): Promise<{ user: SessionUser; clientId: string } & WorkspaceAccess> {
  const access = await requireAccess(handle)
  const { role, clientId } = access.membership
  if (role !== "client" || !clientId) notFound()
  return { ...access, clientId }
}
