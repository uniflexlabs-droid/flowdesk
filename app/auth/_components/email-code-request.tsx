"use client"

import { useTransition } from "react"
import { Loader2Icon, MailIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { requestEmailLink } from "@/app/auth/actions"
import { NETWORK_ERROR, mapAuthError } from "@/lib/auth/errors"

import { isNavigationError, type FormBanner } from "./use-auth-submit"

/**
 * "Email me a sign-in link": one email with both a magic link and a 6-digit
 * code. Always lands on check-email so it never reveals which emails have
 * accounts. On sign-up, `createUser` lets a new person start this way; they
 * then pick a workspace on /onboarding.
 */
export function EmailCodeRequest({
  getValidEmail,
  onEmailError,
  next,
  createUser = false,
  variant = "outline",
  disabled,
  onBanner,
  onPendingChange,
  getCaptchaToken,
  onRequestDone,
}: {
  /** Validates and returns the normalised email, or null (after showing the field error). */
  getValidEmail: () => Promise<string | null>
  onEmailError: (message: string) => void
  next?: string
  createUser?: boolean
  variant?: "default" | "outline"
  disabled?: boolean
  onBanner: (banner: FormBanner | null) => void
  onPendingChange?: (pending: boolean) => void
  /** Turnstile token when Turnstile is on; return null to stop (the caller shows why). */
  getCaptchaToken?: () => string | null | undefined
  /** Called after a request that came back (not redirected), e.g. to reset Turnstile. */
  onRequestDone?: () => void
}) {
  const [pending, startTransition] = useTransition()

  async function send() {
    onBanner(null)
    const email = await getValidEmail()
    if (!email) return
    if (!navigator.onLine) return onBanner({ message: NETWORK_ERROR.message, tone: "info" })
    const captchaToken = getCaptchaToken?.()
    if (captchaToken === null) return

    onPendingChange?.(true)
    startTransition(async () => {
      try {
        const result = await requestEmailLink({ email, next, createUser, captchaToken })
        if (result && !result.ok) {
          if (result.fieldErrors?.email) onEmailError(result.fieldErrors.email)
          if (result.formError) onBanner({ message: result.formError, tone: result.formTone ?? "error" })
        }
      } catch (error) {
        // The action redirects on success; Next is already navigating.
        if (isNavigationError(error)) return
        const mapped = navigator.onLine ? mapAuthError(error) : NETWORK_ERROR
        onBanner({ message: mapped.message, tone: mapped.tone ?? "error" })
      } finally {
        onRequestDone?.()
        onPendingChange?.(false)
      }
    })
  }

  return (
    <Button
      type="button"
      variant={variant}
      size="lg"
      className="w-full"
      disabled={pending || disabled}
      onClick={send}
    >
      {pending ? (
        <>
          <Loader2Icon strokeWidth={1.8} className="animate-spin" aria-hidden="true" />
          Sending link…
        </>
      ) : (
        <>
          <MailIcon strokeWidth={1.8} aria-hidden="true" />
          Email me a sign-in link
        </>
      )}
    </Button>
  )
}
