"use client"

import { useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { buttonVariants } from "@/components/ui/button"
import { requestPasswordReset } from "@/app/auth/actions"
import { emailOnlySchema } from "@/lib/auth/schemas"

import { AuthCard } from "./auth-card"
import { FormAlert } from "./form-alert"
import { FormField } from "@/components/flowdesk/form-field"
import { ResendButton } from "./resend-button"
import { SubmitButton } from "./submit-button"
import { useAuthSubmit } from "./use-auth-submit"

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const form = useForm({
    resolver: zodResolver(emailOnlySchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { email: "" },
  })
  const submit = useAuthSubmit(form, requestPasswordReset, {
    onSuccess: (result) => setSentTo(result.email),
  })

  return (
    <AuthCard
      title="Reset your password"
      description="Enter the email you sign in with. We'll send you a link to choose a new password."
    >
      {sentTo ? (
        <FormAlert
          tone="success"
          message={`If an account exists for ${sentTo}, we've sent a reset link.`}
        />
      ) : submit.banner ? (
        <FormAlert tone={submit.banner.tone} message={submit.banner.message} />
      ) : null}

      {sentTo ? (
        <div className="grid gap-3">
          <ResendButton email={sentTo} reason="reset" startCoolingDown />
          <button
            type="button"
            className={buttonVariants({ variant: "ghost", size: "lg", className: "w-full" })}
            onClick={() => {
              setSentTo(null)
              form.reset({ email: "" })
            }}
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={submit.onSubmit} aria-busy={submit.pending} className="grid gap-5.5">
          <FormField
            form={form}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="name@company.in"
            readOnly={submit.pending}
          />
          <SubmitButton pending={submit.pending} label="Send reset link" pendingLabel="Sending…" />
        </form>
      )}

      <p className="text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/auth/login" className={buttonVariants({ variant: "link", className: "text-sm" })}>
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  )
}
