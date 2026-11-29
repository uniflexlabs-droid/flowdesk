import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { AuthCard } from "@/app/auth/_components/auth-card"
import { AuthShell } from "@/app/auth/_components/auth-shell"
import { workspaceKind, workspaceName } from "@/lib/auth/schemas"
import { createClient } from "@/lib/server"

import { WorkspaceForm } from "./_components/workspace-form"

export const metadata: Metadata = { title: "Set up your workspace · FlowDesk" }

// For signed-in people without a workspace (Google or magic-link sign-ups).
export default function OnboardingPage() {
  return (
    <AuthShell>
      <AuthCard
        title="Set up your workspace"
        description="One last step. Tell us what you run and we'll get your workspace ready."
      >
        <Suspense fallback={<div className="min-h-[260px]" />}>
          <Onboarding />
        </Suspense>
      </AuthCard>
    </AuthShell>
  )
}

async function Onboarding() {
  // getClaims() checks token expiry against the clock, so the session check must
  // run per request, never in the per-session prerender Partial Prefetching does.
  await connection()
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims) redirect("/auth/login?next=/onboarding")

  const membership = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", claims.sub)
    .limit(1)
  if (membership.data && membership.data.length > 0) redirect("/dashboard")

  // Prefill from sign-up metadata, or the name Google provides.
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>
  const kind = workspaceKind.safeParse(metadata.kind)
  const savedName = workspaceName.safeParse(metadata.workspace_name)
  const personName = workspaceName.safeParse(metadata.full_name ?? metadata.name)

  return (
    <WorkspaceForm
      defaultKind={kind.success ? kind.data : "business"}
      defaultName={savedName.success ? savedName.data : personName.success ? personName.data : ""}
    />
  )
}
