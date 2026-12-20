"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { FormAlert } from "@/app/auth/_components/form-alert"
import { FormField } from "@/app/auth/_components/form-field"
import { SubmitButton } from "@/app/auth/_components/submit-button"
import { isNavigationError } from "@/app/auth/_components/use-auth-submit"
import type { Result } from "@/lib/result"
import { acceptLabel, setupFullName } from "@/modules/identity"

/** PG-02 §8: a failed join saves nothing, and a retry never makes a second membership. */
export function joinFailedMessage(workspaceName: string): string {
  return `We couldn't join you to ${workspaceName}. Nothing was saved. Try again.`
}

const withName = z.object({ fullName: setupFullName })
const withoutName = z.object({ fullName: z.string().optional() })

type Values = { fullName?: string }

/**
 * The Accept screen's form (PG-02 §5.3): one button, plus "Your name" for an
 * invitee whose profile has none yet. The token and name are all it sends.
 */
export function AcceptInviteForm({
  token,
  kind,
  workspaceName,
  needsName,
  accept,
}: {
  token: string
  kind: "member" | "client"
  workspaceName: string
  needsName: boolean
  accept: (input: { token: string; fullName?: string }) => Promise<Result<never>>
}) {
  const [pending, startTransition] = useTransition()
  const [banner, setBanner] = useState<string | null>(null)
  const form = useForm<Values>({
    resolver: zodResolver(needsName ? withName : withoutName),
    mode: "onTouched",
    defaultValues: { fullName: "" },
  })

  const onSubmit = form.handleSubmit((values) => {
    setBanner(null)
    startTransition(async () => {
      try {
        const result = await accept(needsName ? { token, fullName: values.fullName } : { token })
        if (result.ok) return
        const { code, message, fieldErrors } = result.error
        const nameError = fieldErrors?.fullName?.[0]
        if (code === "VALIDATION" && nameError) {
          form.setError("fullName", { type: "server", message: nameError }, { shouldFocus: true })
          return
        }
        // FORBIDDEN, LIMIT_REACHED, NOT_FOUND and UNAUTHENTICATED carry their own words.
        setBanner(code === "INTERNAL" || code === "VALIDATION" ? joinFailedMessage(workspaceName) : message)
      } catch (error) {
        // Success redirects; Next is already navigating.
        if (isNavigationError(error)) return
        setBanner(joinFailedMessage(workspaceName))
      }
    })
  })

  const label = acceptLabel(kind, workspaceName)

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending} className="grid gap-5.5">
      {banner ? <FormAlert tone="error" message={banner} /> : null}
      {needsName ? (
        <FormField
          form={form}
          name="fullName"
          label="Your name"
          autoComplete="name"
          placeholder="Asha Rao"
          hint="Shown to your team."
          readOnly={pending}
        />
      ) : null}
      <SubmitButton pending={pending} label={label} pendingLabel="Joining…" arrow />
    </form>
  )
}
