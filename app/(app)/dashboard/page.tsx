import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { LogOutIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AuthNotice } from "@/app/auth/_components/auth-notice"
import { signOut } from "@/app/auth/actions"
import { createClient } from "@/lib/server"

export const metadata: Metadata = { title: "Dashboard · FlowDesk" }

// Placeholder until the real dashboard is built. The static shell renders at
// once; the session read streams in behind <Suspense> (cacheComponents).
export default function DashboardPage() {
  return (
    <main className="mx-auto grid w-full max-w-[1320px] gap-6 p-[max(1rem,env(safe-area-inset-left))] sm:p-8">
      <header className="grid gap-2">
        <p className="flex items-center gap-2 text-xs leading-4 font-semibold tracking-[0.04em] text-muted-foreground uppercase">
          <i aria-hidden="true" className="size-2.5 rounded-xs bg-lilac" />
          Dashboard
        </p>
        <h1 className="text-[40px] leading-11 font-bold tracking-[-0.045em] text-ink">Welcome</h1>
      </header>
      <Suspense fallback={<Card className="min-h-36 max-w-xl" aria-busy="true" />}>
        <Account />
      </Suspense>
      <Suspense fallback={null}>
        <AuthNotice />
      </Suspense>
    </main>
  )
}

async function Account() {
  // getClaims() checks token expiry against the clock, so the session check must
  // run per request, never in the per-session prerender Partial Prefetching does.
  await connection()
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims) redirect("/auth/login?next=/dashboard")

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("role, workspaces(name)")
    .eq("user_id", claims.sub)
    .order("created_at")
    .limit(1)
    .maybeSingle()

  const workspace = membership?.workspaces as { name: string } | null | undefined
  if (!workspace) redirect("/onboarding")

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>{workspace.name}</CardTitle>
        <CardDescription>
          Signed in as <span className="font-semibold text-ink">{claims.email}</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={signOut}>
          <Button type="submit" variant="outline">
            <LogOutIcon strokeWidth={1.8} aria-hidden="true" />
            Sign out
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
