import type { EmailOtpType } from "@supabase/supabase-js"
import { NextResponse, type NextRequest } from "next/server"

import { trackAccountCreated } from "@/lib/auth/account-created"
import { logAuthIssue } from "@/lib/auth/log"
import { trackSignIn } from "@/lib/auth/signed-in"
import { getRequestId } from "@/lib/request-id.server"
import { createClient } from "@/lib/server"
import { resolvePostAuthPath } from "@/modules/identity/server"

// Email links (sign-up confirmation, magic link, password recovery, email
// change) land here as /auth/confirm?token_hash=...&type=...&next=...
// verifyOtp sets the session cookies through cookies(); Next writes those onto
// the redirect response returned below.

const HANDLED_TYPES = ["signup", "email", "magiclink", "recovery", "email_change"] as const
type HandledType = (typeof HANDLED_TYPES)[number]

function isHandledType(value: string | null): value is HandledType {
  return HANDLED_TYPES.includes(value as HandledType)
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const tokenHash = searchParams.get("token_hash")
  const type = searchParams.get("type")
  const next = searchParams.get("next")

  const to = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin))

  if (!tokenHash || !isHandledType(type)) {
    return to("/auth/error?reason=unknown")
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.verifyOtp({
    type: type as EmailOtpType,
    token_hash: tokenHash,
  })

  if (error) {
    logAuthIssue(`confirm:${type}`, error)
    if (error.code === "otp_expired") {
      // Supabase reports used and expired links the same way. A link that fails
      // while the browser already has a session was most likely used already.
      // An expired reset link offers a new reset link (PG-02 §8).
      if (type === "recovery") return to("/auth/error?reason=expired-reset")
      const { data } = await supabase.auth.getClaims()
      return to(`/auth/error?reason=${data?.claims ? "used" : "expired"}`)
    }
    return to("/auth/error?reason=unknown")
  }

  const requestId = await getRequestId()
  switch (type) {
    case "recovery":
      return to("/auth/update-password")
    case "email_change": {
      // Both addresses confirm a change (double_confirm_changes). The first
      // link returns no session: the change waits for the other one.
      const notice = data.session ? "email-changed" : "email-change-half"
      return to(await resolvePostAuthPath(supabase, next, { notice, requestId }))
    }
    case "signup": {
      await trackAccountCreated(supabase, "password")
      return to(await resolvePostAuthPath(supabase, next, { notice: "email-confirmed", requestId }))
    }
    case "email":
    case "magiclink": {
      await trackSignIn(supabase, "link")
      return to(await resolvePostAuthPath(supabase, next, { notice: "signed-in", requestId }))
    }
  }
}
