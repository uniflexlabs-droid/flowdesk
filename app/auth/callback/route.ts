import { NextResponse, type NextRequest } from "next/server"

import { logAuthIssue } from "@/lib/auth/log"
import { withNotice } from "@/lib/auth/notices"
import { resolvePostAuthPath } from "@/lib/auth/post-auth"
import { createClient } from "@/lib/server"

// OAuth (Google) returns here as /auth/callback?code=...&next=..., or with
// ?error=...&error_description=... when the user cancels or the provider fails.
// The PKCE code verifier cookie was set by the browser client that started the
// flow; exchangeCodeForSession reads it and sets the session cookies through
// cookies(), which Next writes onto the redirect below.

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const to = (path: string) => NextResponse.redirect(new URL(path, origin))

  const providerError = searchParams.get("error")
  if (providerError) {
    // error_description is provider text: log the code only, never show it.
    logAuthIssue("callback:provider", { code: providerError })
    return to("/auth/error?reason=oauth")
  }

  const code = searchParams.get("code")
  if (!code) return to("/auth/error?reason=oauth")

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    logAuthIssue("callback:exchange", error)
    return to("/auth/error?reason=oauth")
  }

  const path = await resolvePostAuthPath(supabase, searchParams.get("next"))
  return to(withNotice(path, "signed-in"))
}
