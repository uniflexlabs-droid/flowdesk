"use client"

import { useEffect, useState, useTransition } from "react"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { resendEmail } from "@/app/auth/actions"
import { NETWORK_ERROR, UNKNOWN_ERROR } from "@/lib/auth/errors"
import type { ResendReason } from "@/lib/auth/schemas"

const COOLDOWN_SECONDS = 60

function formatCountdown(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

/**
 * Sends the email again, then locks for 60 s with a visible countdown
 * ("Resend in 0:59"). `startCoolingDown` starts the lock on mount, for screens
 * that appear right after an email was sent.
 */
export function ResendButton({
  email,
  reason,
  next,
  label = "Resend email",
  startCoolingDown = false,
  variant = "outline",
  onError,
}: {
  email: string
  reason: ResendReason
  next?: string
  label?: string
  startCoolingDown?: boolean
  variant?: "outline" | "link" | "ghost"
  /** Where to show a failure (defaults to an error toast). */
  onError?: (message: string) => void
}) {
  const [secondsLeft, setSecondsLeft] = useState(startCoolingDown ? COOLDOWN_SECONDS : 0)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    if (secondsLeft <= 0) return
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [secondsLeft])

  const fail = (message: string) => (onError ? onError(message) : toast.error(message))

  function send() {
    if (!navigator.onLine) return fail(NETWORK_ERROR.message)
    startTransition(async () => {
      try {
        const result = await resendEmail({ email, reason, next })
        if (result.ok) {
          toast.success("Sent. Check your inbox.")
          setSecondsLeft(COOLDOWN_SECONDS)
        } else {
          fail(result.formError ?? Object.values(result.fieldErrors ?? {})[0] ?? UNKNOWN_ERROR.message)
        }
      } catch {
        fail(navigator.onLine ? UNKNOWN_ERROR.message : NETWORK_ERROR.message)
      }
    })
  }

  const coolingDown = secondsLeft > 0
  return (
    <Button
      type="button"
      variant={variant}
      size={variant === "link" ? "default" : "lg"}
      className={variant === "link" ? undefined : "w-full"}
      disabled={pending || coolingDown}
      onClick={send}
      aria-live="polite"
    >
      {pending ? (
        <>
          <Loader2Icon strokeWidth={1.8} className="animate-spin" aria-hidden="true" />
          Sending…
        </>
      ) : coolingDown ? (
        <span className="num">Resend in {formatCountdown(secondsLeft)}</span>
      ) : (
        label
      )}
    </Button>
  )
}
