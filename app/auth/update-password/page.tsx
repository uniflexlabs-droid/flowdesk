import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { buttonVariants } from "@/components/ui/button"
import { createClient } from "@/lib/server"

import { AuthCard } from "../_components/auth-card"
import { UpdatePasswordForm } from "../_components/update-password-form"

export const metadata: Metadata = { title: "Choose a new password · FlowDesk" }

// Reached from the recovery email through /auth/confirm, which sets a session.
// Without one there is nothing to update, so the link must have expired.
export default function UpdatePasswordPage() {
  return (
    <AuthCard
      title="Choose a new password"
      description="Once it is saved, we sign you out on your other devices."
    >
      <Suspense fallback={<div className="min-h-[260px]" />}>
        <RequireSession />
      </Suspense>
      <p className="text-sm text-muted-foreground">
        <Link href="/auth/login" className={buttonVariants({ variant: "link", className: "text-sm" })}>
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  )
}

async function RequireSession() {
  // getClaims() checks token expiry against the clock, so the session check must
  // run per request, never in the per-session prerender Partial Prefetching does.
  await connection()
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/auth/error?reason=expired")
  return <UpdatePasswordForm />
}
