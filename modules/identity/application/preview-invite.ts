import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"
import { rateLimit } from "@/lib/rate-limit"
import { ok, toInternal, type Result } from "@/lib/result"

import { peekInvitationRpc } from "../data/team"
import type { WorkspaceRole } from "../domain/landing"
import type { InviteToken } from "../schemas"

/** PG-02 §9: invite page lookups per IP. */
export const INVITE_PEEK_LIMIT = { windowSeconds: 900, maxHits: 30 } as const

export type InvitePreview =
  | {
      state: "pending"
      kind: "member" | "client"
      role: WorkspaceRole
      /** The invited address: for the locked sign-in field and the wrong-account check. */
      email: string
      workspaceName: string
      workspaceHandle: string
      inviterName: string | null
      sentAt: string
      expiresAt: string
    }
  /** Used already: the page offers sign-in (SI-BR-05). */
  | { state: "accepted" }
  /** Unknown, cancelled or expired, never saying which (PG-02 §8). */
  | { state: "unusable" }

/** What /invite/[token] may show, before or after sign-in (PG-02 §5.3). */
export async function previewInvite(
  { supabase, ip, requestId }: { supabase: SupabaseClient<Database>; ip: string; requestId: string },
  { token }: InviteToken,
): Promise<Result<InvitePreview>> {
  try {
    const limited = await rateLimit("invite_peek", `ip:${ip}`, INVITE_PEEK_LIMIT, requestId)
    if (!limited.ok) return limited

    const { data, error } = await peekInvitationRpc(supabase, token)
    if (error) return toInternal(error, requestId, "identity.previewInvite")
    if (data.state === "accepted") return ok({ state: "accepted" })
    if (data.state !== "pending" || !data.email || !data.workspace_handle) return ok({ state: "unusable" })
    return ok({
      state: "pending",
      kind: data.kind === "client" ? "client" : "member",
      role: data.role,
      email: data.email,
      workspaceName: data.workspace_name,
      workspaceHandle: data.workspace_handle,
      inviterName: data.inviter_name ?? null,
      sentAt: data.sent_at,
      expiresAt: data.expires_at,
    })
  } catch (error) {
    return toInternal(error, requestId, "identity.previewInvite")
  }
}
