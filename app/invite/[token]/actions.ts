"use server"

import { redirect } from "next/navigation"

import { err, type Result } from "@/lib/result"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { acceptInviteSchema, inviteTokenSchema, invitePath } from "@/modules/identity"
import { acceptInvite } from "@/modules/identity/server"

// /invite/[token] (U11c, PG-02 §5.3). Rule 12: the session, then Zod, then one
// use case, then a Result. There is no workspace to resolve before joining:
// accept_invitation finds it from the token and decides who may join, with
// the invite's role (SI-BR-01, SI-BR-07). The browser sends the token and,
// for a new invitee, a name; nothing else is read.

/** Joins the workspace and goes to the role's landing page. A retry is safe (SI-AC-08). */
export async function acceptInviteAction(input: unknown): Promise<Result<never>> {
  const requestId = await getRequestId()
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return err("UNAUTHENTICATED", requestId)

  const parsed = acceptInviteSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form"
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message]
    }
    return err("VALIDATION", requestId, { fieldErrors })
  }

  const result = await acceptInvite({ supabase, userId, requestId }, parsed.data)
  if (!result.ok) return result
  redirect(result.data.path)
}

/** "Sign out and continue": ends this session, then sign-in comes back to the invite. */
export async function signOutToInviteAction(input: unknown): Promise<void> {
  const parsed = inviteTokenSchema.safeParse(input)
  const supabase = await createClient()
  await supabase.auth.signOut({ scope: "local" })
  const next = parsed.success ? invitePath(parsed.data.token) : null
  redirect(next ? `/auth/login?next=${encodeURIComponent(next)}` : "/auth/login")
}
