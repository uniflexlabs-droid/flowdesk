"use client"

import { useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { buttonVariants } from "@/components/ui/button"
import { signInWithPassword } from "@/app/auth/actions"
import { AUTH_COPY } from "@/lib/auth/errors"
import { email as emailSchema, signInSchema } from "@/lib/auth/schemas"
import { APP_NAME } from "@/lib/brand"

import { AuthCard } from "./auth-card"
import { Divider } from "./divider"
import { EmailCodeRequest } from "./email-code-request"
import { FormAlert } from "./form-alert"
import { FormField } from "@/components/flowdesk/form-field"
import { GoogleButton } from "./google-button"
import type { InvitedSignIn } from "./invited-email"
import { PasswordField } from "./password-field"
import { ResendButton } from "./resend-button"
import { SubmitButton } from "./submit-button"
import { useAuthSubmit, type FormBanner } from "./use-auth-submit"

export const INVITED_HINT = "This invite is for this email."

/**
 * One sign-in page for owners, admins, members and clients (PG-02 §3). There
 * is no role choice: where someone lands depends on their memberships.
 */
export function LoginForm({
  next,
  invited,
  sessionExpired,
  oauthFailed,
}: {
  next?: string
  /** Signing in to accept an invite: its email, locked (PG-02 §5.3). */
  invited?: InvitedSignIn
  sessionExpired?: boolean
  oauthFailed?: boolean
}) {
  const [linkPending, setLinkPending] = useState(false)

  const form = useForm({
    resolver: zodResolver(signInSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { email: invited?.email ?? "", password: "", next },
  })
  const submit = useAuthSubmit(form, signInWithPassword)
  const busy = submit.pending || linkPending

  const initialBanner: FormBanner | null = oauthFailed
    ? { message: AUTH_COPY.oauthSignInFailed, tone: "error" }
    : sessionExpired
      ? { message: AUTH_COPY.sessionEnded, tone: "info" }
      : null
  const banner = submit.banner ?? initialBanner

  const emailForResend = emailSchema.safeParse(form.getValues("email"))

  const forgotLink = (
    <Link
      href="/auth/forgot-password"
      className={buttonVariants({ variant: "link" })}
      tabIndex={busy ? -1 : undefined}
    >
      Forgot password?
    </Link>
  )

  return (
    <AuthCard title="Welcome back" description="Sign in to your workspace or client portal">
      {banner ? (
        <FormAlert tone={banner.tone} message={banner.message} autoFocus={Boolean(submit.banner)}>
          {banner.action === "resend-confirmation" && emailForResend.success ? (
            <ResendButton
              email={emailForResend.data}
              reason="signup"
              next={next}
              variant="link"
              label="Resend"
              onError={(message) => submit.setBanner({ message, tone: "error" })}
            />
          ) : null}
        </FormAlert>
      ) : null}

      <form noValidate onSubmit={submit.onSubmit} aria-busy={busy} className="grid gap-5.5">
        <FormField
          form={form}
          name="email"
          label="Email"
          type="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="name@company.in"
          readOnly={busy || Boolean(invited)}
          hint={invited ? INVITED_HINT : undefined}
        />

        <PasswordField
          form={form}
          name="password"
          autoComplete="current-password"
          labelAside={forgotLink}
          readOnly={busy}
        />

        <SubmitButton pending={submit.pending} label="Sign in" pendingLabel="Signing in…" arrow />
      </form>

      <Divider />
      <div className="grid gap-3">
        <GoogleButton next={invited?.googleNext ?? next} disabled={busy} />
        <EmailCodeRequest
          getValidEmail={async () => {
            form.clearErrors()
            const valid = await form.trigger("email", { shouldFocus: true })
            return valid ? emailSchema.parse(form.getValues("email")) : null
          }}
          onEmailError={(message) =>
            form.setError("email", { type: "server", message }, { shouldFocus: true })
          }
          next={next}
          variant="outline"
          disabled={busy}
          onBanner={submit.setBanner}
          onPendingChange={setLinkPending}
        />
      </div>

      <p className="text-sm text-muted-foreground">
        New to {APP_NAME}?{" "}
        <Link
          href={next ? `/auth/sign-up?next=${encodeURIComponent(next)}` : "/auth/sign-up"}
          className={buttonVariants({ variant: "link", className: "text-sm" })}
        >
          Create a workspace
        </Link>
      </p>
    </AuthCard>
  )
}
