"use server"

import { redirect } from "next/navigation"

import { err, type Result } from "@/lib/result"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { switchWorkspaceSchema } from "@/modules/identity"
import { switchWorkspace } from "@/modules/identity/server"

/**
 * The account menu's workspace switcher (PG-02 §6). Session first, then Zod,
 * then one use case, which checks the membership and remembers the choice. The
 * browser sends only a handle; the role comes from the database. On success it
 * redirects to that workspace's page for the person's role.
 */
export async function switchWorkspaceAction(input: unknown): Promise<Result<never>> {
  const requestId = await getRequestId()
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims?.sub) return err("UNAUTHENTICATED", requestId)

  const parsed = switchWorkspaceSchema.safeParse(input)
  if (!parsed.success) return err("NOT_FOUND", requestId)

  const result = await switchWorkspace({ supabase, userId: data.claims.sub, requestId }, parsed.data)
  if (!result.ok) return result
  redirect(result.data.path)
}
