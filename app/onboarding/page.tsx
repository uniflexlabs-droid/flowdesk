import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { AuthCard } from "@/app/auth/_components/auth-card"
import { AuthShell } from "@/app/auth/_components/auth-shell"
import { createClient } from "@/lib/server"
import { setupFullName } from "@/modules/identity"
import { resolvePostAuthPath } from "@/modules/identity/server"

import { WorkspaceForm } from "./_components/workspace-form"

export const metadata: Metadata = { title: "Set up your workspace" }

// Step 3 of sign-up (PG-01 §5): every signed-in account without a workspace
// lands here, and comes back here until setup is done (SU-BR-07).
export default function OnboardingPage() {
  return (
    <AuthShell>
      <AuthCard
        title="Set up your workspace"
        description="One last step. Tell us who you are and what you run."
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
  if (membership.data && membership.data.length > 0) redirect(await resolvePostAuthPath(supabase))

  // Your name: the profile's, else the name Google gives (full_name or name).
  const profile = await supabase.from("profiles").select("full_name").eq("id", claims.sub).maybeSingle()
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>
  const candidates = [profile.data?.full_name, metadata.full_name, metadata.name]
  const prefill = candidates.map((value) => setupFullName.safeParse(value)).find((result) => result.success)

  return <WorkspaceForm defaultFullName={prefill?.success ? prefill.data : ""} />
}
