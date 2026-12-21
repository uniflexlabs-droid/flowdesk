"use client"

import { useId } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { Controller, useForm } from "react-hook-form"

import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { verifyEmailCode } from "@/app/auth/actions"
import { verifyCodeSchema } from "@/lib/auth/schemas"

import { FormAlert } from "./form-alert"
import { FieldMessage } from "@/components/flowdesk/form-field"
import { ResendButton } from "./resend-button"
import { SubmitButton } from "./submit-button"
import { useAuthSubmit } from "./use-auth-submit"

/**
 * Six-digit code from the sign-in email. Pasting fills every slot (input-otp
 * handles it), and the form submits by itself on the sixth digit.
 */
export function VerifyCodeForm({ email, next }: { email: string; next?: string }) {
  const id = useId()
  const form = useForm({
    resolver: zodResolver(verifyCodeSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { email, code: "", next },
  })
  const submit = useAuthSubmit(form, verifyEmailCode)
  const error = form.formState.errors.code?.message

  return (
    <>
      {submit.banner ? <FormAlert tone={submit.banner.tone} message={submit.banner.message} /> : null}

      <form noValidate onSubmit={submit.onSubmit} aria-busy={submit.pending} className="grid gap-5.5">
        <div className="grid gap-2">
          <Label htmlFor={id}>6-digit code</Label>
          <Controller
            control={form.control}
            name="code"
            render={({ field }) => (
              <InputOTP
                id={id}
                ref={field.ref}
                name={field.name}
                value={field.value}
                onBlur={field.onBlur}
                onChange={(value) => {
                  field.onChange(value)
                  if (error) form.clearErrors("code")
                }}
                onComplete={() => {
                  if (!submit.pending) void submit.onSubmit()
                }}
                maxLength={6}
                pattern={REGEXP_ONLY_DIGITS}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                readOnly={submit.pending}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
              >
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <InputOTPSlot key={index} index={index} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            )}
          />
          <FieldMessage id={id} error={error} />
        </div>

        <SubmitButton pending={submit.pending} label="Sign in" pendingLabel="Checking code…" arrow />
      </form>

      <ResendButton
        email={email}
        reason="link"
        next={next}
        label="Resend code"
        startCoolingDown
        onError={(message) => submit.setBanner({ message, tone: "error" })}
      />
    </>
  )
}
