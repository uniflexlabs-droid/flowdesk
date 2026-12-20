import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { createClient } from "@/lib/server"
import { resolvePostAuthPath } from "@/modules/identity/server"

import { invitedSignIn } from "../_components/invited-email"
import { SignUpForm } from "../_components/sign-up-form"
import { param } from "../_components/search-params"

export const metadata: Metadata = { title: "Create your account" }

export default function SignUpPage({ searchParams }: PageProps<"/auth/sign-up">) {
  return (
    <Suspense fallback={<div className="min-h-[560px] w-full max-w-[400px]" />}>
      <SignUp searchParams={searchParams} />
    </Suspense>
  )
}

async function SignUp({ searchParams }: Pick<PageProps<"/auth/sign-up">, "searchParams">) {
  // A signed-in person has nothing to sign up for: send them on to their
  // landing page (PG-02 §4), or to /onboarding if they have no workspace yet (PG-01 §8).
  // getClaims() checks expiry against the clock, so it runs per request.
  await connection()
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (data?.claims) redirect(await resolvePostAuthPath(supabase))

  const sp = await searchParams
  const next = param(sp.next)
  return <SignUpForm next={next} invited={await invitedSignIn(next)} oauthFailed={param(sp.error) === "oauth"} />
}
