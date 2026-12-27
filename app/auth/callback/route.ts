import { NextResponse, type NextRequest } from "next/server"

import { logAuthIssue } from "@/lib/auth/log"
import { trackSignIn } from "@/lib/auth/signed-in"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { withNotice } from "@/lib/auth/notices"
import { safeNext } from "@/lib/auth/redirect"
import { finishGoogleLink, resolvePostAuthPath } from "@/modules/identity/server"

// OAuth (Google) returns here as /auth/callback?code=...&next=..., or with
// ?error=...&error_description=... when the user cancels or the provider fails.
// A failure goes back to the page that started it, keeping `next`: the sign-up
// page when GoogleButton set `from=sign-up` (PG-01 §8), else the sign-in page
// (PG-02 §8). Each shows its own message for ?error=oauth.
// The PKCE code verifier cookie was set by the browser client that started the
// flow; exchangeCodeForSession reads it and sets the session cookies through
// cookies(), which Next writes onto the redirect below.
// "Link Google" on Settings › Account (U12e) comes back here with link=google:
// it returns to that page with a notice, and is not a sign-in.

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const to = (path: string) => NextResponse.redirect(new URL(path, origin))
  const linking = searchParams.get("link") === "google"
  const backToAccount = (notice: "google-linked" | "google-mismatch" | "google-link-failed") =>
    to(withNotice(safeNext(searchParams.get("next"), "/dashboard"), notice))
  const failed = () => {
    if (linking) return backToAccount("google-link-failed")
    const page = searchParams.get("from") === "sign-up" ? "/auth/sign-up" : "/auth/login"
    const params = new URLSearchParams({ error: "oauth" })
    const next = searchParams.get("next")
    if (next) params.set("next", next)
    return to(`${page}?${params}`)
  }

  const providerError = searchParams.get("error")
  if (providerError) {
    // error_description is provider text: log the code only, never show it.
    logAuthIssue("callback:provider", { code: providerError })
    return failed()
  }

  const code = searchParams.get("code")
  if (!code) return failed()

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    logAuthIssue("callback:exchange", error)
    return failed()
  }

  if (linking) {
    const outcome = await finishGoogleLink(supabase)
    return backToAccount(outcome === "linked" ? "google-linked" : outcome === "mismatch" ? "google-mismatch" : "google-link-failed")
  }

  await trackSignIn(supabase, "google")

  return to(
    await resolvePostAuthPath(supabase, searchParams.get("next"), { notice: "signed-in", requestId: await getRequestId() }),
  )
}
