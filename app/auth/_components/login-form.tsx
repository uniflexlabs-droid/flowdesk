"use client"

import { useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { buttonVariants } from "@/components/ui/button"
import { signInWithPassword } from "@/app/auth/actions"
import { AUTH_COPY } from "@/lib/auth/errors"
import { email as emailSchema, signInSchema } from "@/lib/auth/schemas"

import { AuthCard } from "./auth-card"
import { Divider } from "./divider"
import { EmailCodeRequest } from "./email-code-request"
import { FormAlert } from "./form-alert"
import { FormField } from "./form-field"
import { GOOGLE_AUTH_ENABLED, GoogleButton } from "./google-button"
import { PasswordField } from "./password-field"
import { ResendButton } from "./resend-button"
import { RoleSwitch, type SignInRole } from "./role-switch"
import { SubmitButton } from "./submit-button"
import { useAuthSubmit } from "./use-auth-submit"
import { APP_NAME } from "@/lib/brand"

export function LoginForm({ next, sessionExpired }: { next?: string; sessionExpired?: boolean }) {
  const [role, setRole] = useState<SignInRole>("workspace")
  const [linkPending, setLinkPending] = useState(false)

  const form = useForm({
    resolver: zodResolver(signInSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { email: "", password: "", next },
  })
  const submit = useAuthSubmit(form, signInWithPassword)
  const busy = submit.pending || linkPending

  const banner =
    submit.banner ??
    (sessionExpired ? { message: AUTH_COPY.sessionEnded, tone: "info" as const } : null)

  const isClient = role === "client"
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

  const emailLink = (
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
      variant={isClient ? "default" : "outline"}
      disabled={busy}
      onBanner={submit.setBanner}
      onPendingChange={setLinkPending}
    />
  )

  return (
    <AuthCard
      title="Welcome back"
      description={isClient ? "Sign in to your client portal" : "Sign in to your workspace"}
    >
      <RoleSwitch value={role} onChange={setRole} />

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

      <form
        noValidate
        onSubmit={submit.onSubmit}
        aria-busy={busy}
        className="grid gap-5.5"
      >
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
          readOnly={busy}
        />

        {isClient ? emailLink : null}
        {isClient ? <Divider label="or use a password" /> : null}

        <PasswordField
          form={form}
          name="password"
          autoComplete="current-password"
          labelAside={forgotLink}
          readOnly={busy}
        />

        <SubmitButton
          pending={submit.pending}
          label="Sign in"
          pendingLabel="Signing in…"
          variant={isClient ? "outline" : "default"}
          arrow={!isClient}
        />
      </form>

      {isClient ? (
        GOOGLE_AUTH_ENABLED ? <GoogleButton next={next} disabled={busy} /> : null
      ) : (
        <>
          <Divider />
          <div className="grid gap-3">
            <GoogleButton next={next} disabled={busy} />
            {emailLink}
          </div>
        </>
      )}

      {isClient ? (
        <p className="text-sm text-muted-foreground">
          Your workspace sends you an invite. There is nothing to sign up for.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          New to {APP_NAME}?{" "}
          <Link
            href={next ? `/auth/sign-up?next=${encodeURIComponent(next)}` : "/auth/sign-up"}
            className={buttonVariants({ variant: "link", className: "text-sm" })}
          >
            Create an account
          </Link>
        </p>
      )}
    </AuthCard>
  )
}
