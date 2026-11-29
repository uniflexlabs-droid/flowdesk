"use server"

import { redirect } from "next/navigation"

import { fromZod, type ActionResult } from "@/lib/auth/action-result"
import { AUTH_COPY } from "@/lib/auth/errors"
import { logAuthIssue } from "@/lib/auth/log"
import { withNotice } from "@/lib/auth/notices"
import { workspaceSchema } from "@/lib/auth/schemas"
import { createClient } from "@/lib/server"

/**
 * Creates the caller's workspace. Session first, then Zod, then the RPC, which
 * creates the workspace and the owner membership as auth.uid() in one
 * transaction. The browser never sends a user id, role or workspace id.
 */
export async function createWorkspace(input: unknown): Promise<ActionResult> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) {
    return { ok: false, formError: AUTH_COPY.sessionEnded, formTone: "info" }
  }

  const parsed = workspaceSchema.safeParse(input)
  if (!parsed.success) return fromZod(parsed.error)

  // A second submit (another tab) should not create a second workspace.
  const existing = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", data.claims.sub)
    .limit(1)
  if (existing.error) {
    logAuthIssue("onboarding:membership", existing.error)
    return { ok: false, formError: AUTH_COPY.unknown }
  }
  if (existing.data.length > 0) redirect("/dashboard")

  const { error } = await supabase.rpc("create_workspace", {
    p_name: parsed.data.workspaceName,
    p_kind: parsed.data.kind,
  })
  if (error) {
    logAuthIssue("onboarding:create_workspace", error)
    if (error.code === "22023") {
      return { ok: false, fieldErrors: { workspaceName: "Use 2 to 80 characters" } }
    }
    return { ok: false, formError: AUTH_COPY.unknown }
  }

  redirect(withNotice("/dashboard", "workspace-ready"))
}
