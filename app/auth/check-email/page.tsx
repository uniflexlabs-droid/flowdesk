import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { MailIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { email as emailSchema, resendReason, type ResendReason } from "@/lib/auth/schemas"

import { AuthCard, AuthIconTile } from "../_components/auth-card"
import { ResendButton } from "../_components/resend-button"
import { param } from "../_components/search-params"

export const metadata: Metadata = { title: "Check your email · FlowDesk" }

// Shown after sign-up, a sign-in link request and a reset request. The same
// screen appears whether or not the account exists.

const DIFFERENT_EMAIL_HREF: Record<ResendReason, string> = {
  signup: "/auth/sign-up",
  link: "/auth/login",
  reset: "/auth/forgot-password",
}

export default function CheckEmailPage({ searchParams }: PageProps<"/auth/check-email">) {
  return (
    <Suspense fallback={<div className="min-h-[480px] w-full max-w-[400px]" />}>
      <CheckEmail searchParams={searchParams} />
    </Suspense>
  )
}

async function CheckEmail({ searchParams }: Pick<PageProps<"/auth/check-email">, "searchParams">) {
  const sp = await searchParams
  const parsedEmail = emailSchema.safeParse(param(sp.email))
  const parsedReason = resendReason.safeParse(param(sp.reason))
  const reason: ResendReason = parsedReason.success ? parsedReason.data : "link"
  const next = param(sp.next)
  const email = parsedEmail.success ? parsedEmail.data : null

  const sent =
    reason === "link"
      ? "a sign-in link and a 6-digit code"
      : reason === "reset"
        ? "a password reset link"
        : "a link to confirm your email"
  // Matches the dashboard's email OTP expiry (1 hour by default).
  const expiry = reason === "link" ? "Both expire in 1 hour." : "It expires in 1 hour."

  const verifyHref = `/auth/verify?${new URLSearchParams({
    ...(email ? { email } : {}),
    ...(next ? { next } : {}),
  })}`

  return (
    <AuthCard
      title="Check your email"
      icon={
        <AuthIconTile tone="bg-sky">
          <MailIcon strokeWidth={1.8} />
        </AuthIconTile>
      }
      description={
        email ? (
          <>
            We sent {sent} to <strong className="font-semibold text-ink">{email}</strong>. {expiry}
          </>
        ) : (
          <>We sent you an email. {expiry}</>
        )
      }
    >
      <div className="grid gap-3">
        {email ? (
          <ResendButton email={email} reason={reason} next={next} startCoolingDown />
        ) : null}
        {reason === "link" ? (
          <Link
            href={verifyHref}
            className={buttonVariants({ variant: "default", size: "lg", className: "w-full" })}
          >
            Enter a code instead
          </Link>
        ) : null}
        <Link
          href={DIFFERENT_EMAIL_HREF[reason]}
          className={buttonVariants({ variant: "ghost", size: "lg", className: "w-full" })}
        >
          Use a different email
        </Link>
      </div>

      <p className="text-sm text-muted-foreground">Can&apos;t find it? Check spam or promotions.</p>

      <p className="text-sm text-muted-foreground">
        <Link href="/auth/login" className={buttonVariants({ variant: "link", className: "text-sm" })}>
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  )
}
