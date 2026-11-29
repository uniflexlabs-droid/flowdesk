"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { updatePassword } from "@/app/auth/actions"
import { updatePasswordSchema } from "@/lib/auth/schemas"

import { FormAlert } from "./form-alert"
import { PasswordField } from "./password-field"
import { SubmitButton } from "./submit-button"
import { useAuthSubmit } from "./use-auth-submit"

export function UpdatePasswordForm() {
  const form = useForm({
    resolver: zodResolver(updatePasswordSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { password: "", confirmPassword: "" },
  })
  const submit = useAuthSubmit(form, updatePassword)

  return (
    <>
      {submit.banner ? <FormAlert tone={submit.banner.tone} message={submit.banner.message} /> : null}
      <form noValidate onSubmit={submit.onSubmit} aria-busy={submit.pending} className="grid gap-5.5">
        <PasswordField
          form={form}
          name="password"
          label="New password"
          autoComplete="new-password"
          showStrength
          readOnly={submit.pending}
        />
        <PasswordField
          form={form}
          name="confirmPassword"
          label="Confirm new password"
          autoComplete="new-password"
          readOnly={submit.pending}
        />
        <SubmitButton pending={submit.pending} label="Update password" pendingLabel="Updating…" />
      </form>
    </>
  )
}
