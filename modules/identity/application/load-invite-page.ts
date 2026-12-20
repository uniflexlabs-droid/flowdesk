import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import { loadMembership } from "@/lib/auth/guards"
import type { Database } from "@/lib/database.types"
import { ok, toInternal, type Result } from "@/lib/result"

import { ownFullName } from "../data/team"
import { maskEmail } from "../domain/invitations"
import { inviteScreen } from "../domain/invite-screen"
import { workspaceLandingPath, type WorkspaceRole } from "../domain/landing"
import type { InviteToken } from "../schemas"
import { resolvePostAuthPath } from "./post-auth-path"
import { previewInvite } from "./preview-invite"

export type InviteDetails = {
  kind: "member" | "client"
  role: WorkspaceRole
  email: string
  workspaceName: string
  inviterName: string | null
}

/** What /invite/[token] shows (PG-02 §5.3), or where it sends the visitor. */
export type InvitePage =
  | { screen: "redirect"; path: string }
  | { screen: "unusable" }
  | { screen: "signed-out"; invite: InviteDetails }
  /** `needsName`: the profile has no name yet, so the Accept screen asks for one. */
  | { screen: "accept"; invite: InviteDetails; needsName: boolean }
  | { screen: "wrong-account"; maskedEmail: string; workspaceName: string; viaGoogle: boolean }

export type LoadInvitePageContext = {
  /** The user-scoped client; the visitor may be signed out. */
  supabase: SupabaseClient<Database>
  ip: string
  requestId: string
}

export async function loadInvitePage(
  { supabase, ip, requestId }: LoadInvitePageContext,
  { token }: InviteToken,
  { viaGoogle = false }: { viaGoogle?: boolean } = {},
): Promise<Result<InvitePage>> {
  try {
    const preview = await previewInvite({ supabase, ip, requestId }, { token })
    if (!preview.ok) return preview

    const { data: claimsData } = await supabase.auth.getClaims()
    const claims = claimsData?.claims
    const userId = claims?.sub ?? null
    const email = typeof claims?.email === "string" ? claims.email : null

    const invite = preview.data
    const membership =
      userId && invite.state === "pending" ? await loadMembership(supabase, userId, invite.workspaceHandle) : null

    const picked = inviteScreen(
      invite.state === "pending" ? { state: "pending", email: invite.email } : invite,
      userId ? { email, isMemberOfWorkspace: membership?.status === "member" } : null,
      { viaGoogle },
    )

    switch (picked.screen) {
      case "unusable":
        return ok({ screen: "unusable" })
      case "sign-in":
        return ok({ screen: "redirect", path: "/auth/login" })
      case "landing":
        if (membership?.status === "member") {
          return ok({ screen: "redirect", path: workspaceLandingPath(membership.workspace.handle, membership.membership.role) })
        }
        return ok({ screen: "redirect", path: await resolvePostAuthPath(supabase, null, { requestId }) })
    }

    // The remaining screens only follow a pending invite.
    if (invite.state !== "pending") return ok({ screen: "unusable" })
    const details: InviteDetails = {
      kind: invite.kind,
      role: invite.role,
      email: invite.email,
      workspaceName: invite.workspaceName,
      inviterName: invite.inviterName,
    }

    if (picked.screen === "signed-out") return ok({ screen: "signed-out", invite: details })
    if (picked.screen === "wrong-account") {
      return ok({
        screen: "wrong-account",
        maskedEmail: maskEmail(invite.email),
        workspaceName: invite.workspaceName,
        viaGoogle: picked.viaGoogle,
      })
    }

    if (!userId) return ok({ screen: "signed-out", invite: details })
    const profile = await ownFullName(supabase, userId)
    if (profile.error) return toInternal(profile.error, requestId, "identity.loadInvitePage.profile")
    return ok({ screen: "accept", invite: details, needsName: !profile.data?.full_name?.trim() })
  } catch (error) {
    return toInternal(error, requestId, "identity.loadInvitePage")
  }
}
