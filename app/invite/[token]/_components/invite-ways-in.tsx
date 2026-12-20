"use client"

import { useRef, useState } from "react"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Divider } from "@/app/auth/_components/divider"
import { EmailCodeRequest } from "@/app/auth/_components/email-code-request"
import { FormAlert } from "@/app/auth/_components/form-alert"
import { GoogleButton } from "@/app/auth/_components/google-button"
import { TURNSTILE_ENABLED, Turnstile, type TurnstileHandle } from "@/app/auth/_components/turnstile"
import type { FormBanner } from "@/app/auth/_components/use-auth-submit"
import { AUTH_COPY } from "@/lib/auth/errors"
import { invitePath } from "@/modules/identity"

/**
 * The signed-out invite screen (PG-02 §5.3): the invited email, locked, and
 * every way in. It never checks whether that email has an account (PG-02 §8):
 * the email link signs in or creates the account, and the password links go
 * to sign-in or sign-up with the same email locked. Each comes back here.
 */
export function InviteWaysIn({ token, email }: { token: string; email: string }) {
  const [banner, setBanner] = useState<FormBanner | null>(null)
  const [linkPending, setLinkPending] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstile = useRef<TurnstileHandle>(null)

  const next = invitePath(token)
  const nextParam = `next=${encodeURIComponent(next)}`

  function requireCaptcha(): string | null | undefined {
    if (!TURNSTILE_ENABLED) return undefined
    if (captchaToken) return captchaToken
    setBanner({ message: AUTH_COPY.captchaRequired, tone: "info" })
    return null
  }

  return (
    <div className="grid gap-5.5">
      {banner ? <FormAlert tone={banner.tone} message={banner.message} /> : null}

      <div className="grid gap-2">
        <Label htmlFor="invite-email">Email</Label>
        <Input id="invite-email" type="email" value={email} readOnly aria-describedby="invite-email-hint" />
        <p id="invite-email-hint" className="text-xs leading-4 text-muted-foreground">
          This invite is for this email.
        </p>
      </div>

      <Turnstile ref={turnstile} action="invite" onToken={setCaptchaToken} />

      <div className="grid gap-3">
        <EmailCodeRequest
          createUser
          next={next}
          variant="default"
          disabled={linkPending}
          onBanner={setBanner}
          onPendingChange={setLinkPending}
          getCaptchaToken={requireCaptcha}
          onRequestDone={() => turnstile.current?.reset()}
          getValidEmail={async () => email}
          onEmailError={(message) => setBanner({ message, tone: "error" })}
        />
        <GoogleButton next={invitePath(token, { viaGoogle: true })} disabled={linkPending} />
      </div>

      <Divider />
      <div className="grid gap-3">
        <Link
          href={`/auth/login?${nextParam}`}
          className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}
        >
          Sign in with a password
        </Link>
        <Link
          href={`/auth/sign-up?${nextParam}`}
          className={buttonVariants({ variant: "link", className: "justify-self-center text-sm" })}
        >
          Create a password instead
        </Link>
      </div>
    </div>
  )
}
