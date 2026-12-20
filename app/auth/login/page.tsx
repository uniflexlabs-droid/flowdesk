import { Suspense } from "react"
import type { Metadata } from "next"

import { invitedSignIn } from "../_components/invited-email"
import { LoginForm } from "../_components/login-form"
import { param } from "../_components/search-params"

export const metadata: Metadata = { title: "Sign in" }

// searchParams is request data, so the part that reads it streams in behind
// <Suspense> (cacheComponents). The fallback keeps the card's footprint.
export default function LoginPage({ searchParams }: PageProps<"/auth/login">) {
  return (
    <Suspense fallback={<div className="min-h-[560px] w-full max-w-[400px]" />}>
      <Login searchParams={searchParams} />
    </Suspense>
  )
}

async function Login({ searchParams }: Pick<PageProps<"/auth/login">, "searchParams">) {
  const sp = await searchParams
  const next = param(sp.next)
  return (
    <LoginForm
      next={next}
      invited={await invitedSignIn(next)}
      sessionExpired={param(sp.reason) === "session-expired"}
      oauthFailed={param(sp.error) === "oauth"}
    />
  )
}
