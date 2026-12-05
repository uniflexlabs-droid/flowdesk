"use client"

import { useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Loader2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { siteUrl } from "@/lib/auth/site-url"
import { createClient } from "@/lib/client"
import { publicEnv } from "@/lib/env"

/** Rendered only when the Google provider is configured in Supabase. */
export const GOOGLE_AUTH_ENABLED = publicEnv().NEXT_PUBLIC_GOOGLE_AUTH_ENABLED

/**
 * Starts Google OAuth with the browser client, which stores the PKCE verifier
 * cookie that /auth/callback needs. `next` survives through the callback URL.
 * `from="sign-up"` sends a cancelled or failed attempt back to the sign-up page.
 */
export function GoogleButton({
  next,
  disabled,
  from,
}: {
  next?: string
  disabled?: boolean
  from?: "sign-up"
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)

  if (!GOOGLE_AUTH_ENABLED) return null

  async function start() {
    setPending(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: siteUrl("/auth/callback", { next, from }) },
    })
    // On success the browser is already leaving for Google.
    if (error) {
      setPending(false)
      router.push(from === "sign-up" ? "/auth/sign-up?error=oauth" : "/auth/error?reason=oauth")
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="w-full"
      disabled={pending || disabled}
      onClick={start}
    >
      {pending ? (
        <Loader2Icon strokeWidth={1.8} className="animate-spin" aria-hidden="true" />
      ) : (
        <Image src="/brand/google.svg" alt="" width={18} height={18} unoptimized />
      )}
      Continue with Google
    </Button>
  )
}
