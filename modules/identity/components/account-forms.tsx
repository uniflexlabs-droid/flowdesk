"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, MailIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { SAVE_FAILED_MESSAGE, applyServerErrors } from "@/components/flowdesk/form-errors"
import { FormField } from "@/components/flowdesk/form-field"
import { UnsavedChangesGuard } from "@/components/flowdesk/navigation-guard"
import { SectionCard } from "@/components/flowdesk/section-card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import {
  changeEmailSchema,
  changePasswordSchema,
  profileSchema,
  type ChangeEmail,
  type ChangeEmailInput,
  type ChangePassword,
  type ChangePasswordInput,
  type Profile,
  type ProfileInput,
} from "../schemas"
import type { AccountActions } from "./account-types"
import { AvatarUpload } from "./avatar-upload"

// Settings › Account (U12e): Profile, Email and Password, each saved on its own.

function FormAlert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <Alert tone="error" role="alert">
      <CircleAlertIcon strokeWidth={1.8} aria-hidden="true" />
      <AlertDescription>
        <p>{message}</p>
      </AlertDescription>
    </Alert>
  )
}

export function ProfileCard({
  fullName,
  avatarUrl,
  email,
  actions,
}: {
  fullName: string | null
  avatarUrl: string | null
  email: string | null
  actions: Pick<AccountActions, "updateProfile" | "createAvatarUpload" | "saveAvatar" | "removeAvatar">
}) {
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const form = useForm<ProfileInput, unknown, Profile>({
    resolver: zodResolver(profileSchema),
    mode: "onTouched",
    defaultValues: { fullName: fullName ?? "" },
  })
  const { isDirty } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      try {
        const result = await actions.updateProfile(values)
        if (result.ok) {
          form.reset(values)
          toast.success("Changes saved.")
          return
        }
        setFormError(applyServerErrors(form, result, ["fullName"]))
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending}>
      <UnsavedChangesGuard when={isDirty && !pending} />
      <SectionCard
        title="Profile"
        description="How your team and clients see you."
        footer={
          <Button type="submit" loading={pending} disabled={!isDirty}>
            Save changes
          </Button>
        }
      >
        <FormAlert message={formError} />
        <AvatarUpload avatarUrl={avatarUrl} fullName={fullName} email={email} actions={actions} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField form={form} name="fullName" label="Full name" autoComplete="name" readOnly={pending} />
        </div>
      </SectionCard>
    </form>
  )
}

export function EmailCard({
  email,
  pendingEmail,
  changeEmail,
}: {
  email: string | null
  pendingEmail: string | null
  changeEmail: AccountActions["changeEmail"]
}) {
  const [formError, setFormError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(pendingEmail)
  const [pending, startTransition] = useTransition()
  const form = useForm<ChangeEmailInput, unknown, ChangeEmail>({
    resolver: zodResolver(changeEmailSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  })

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      try {
        const result = await changeEmail(values)
        if (result.ok) {
          form.reset({ email: "" })
          setSentTo(values.email)
          return
        }
        setFormError(applyServerErrors(form, result, ["email"]))
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending}>
      <SectionCard
        title="Email"
        description={
          <>
            You sign in with <strong className="font-semibold text-ink">{email}</strong>.
          </>
        }
        footer={
          <Button type="submit" variant="outline" loading={pending}>
            Change email
          </Button>
        }
      >
        <FormAlert message={formError} />
        {sentTo ? (
          <Alert tone="info" role="status">
            <MailIcon strokeWidth={1.8} aria-hidden="true" />
            <AlertDescription>
              <p>
                We’ve sent a link to {email} and to {sentTo}. The change happens when you open both.
              </p>
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            form={form}
            name="email"
            label="New email"
            type="email"
            autoComplete="email"
            inputMode="email"
            readOnly={pending}
          />
        </div>
      </SectionCard>
    </form>
  )
}

export function PasswordCard({
  changePassword,
  sendPasswordLink,
}: {
  changePassword: AccountActions["changePassword"]
  sendPasswordLink: AccountActions["sendPasswordLink"]
}) {
  const [formError, setFormError] = useState<string | null>(null)
  const [linkSentTo, setLinkSentTo] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [sending, startSending] = useTransition()
  const form = useForm<ChangePasswordInput, unknown, ChangePassword>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onTouched",
    defaultValues: { currentPassword: "", newPassword: "" },
  })
  const { isDirty } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      try {
        const result = await changePassword(values)
        if (result.ok) {
          form.reset({ currentPassword: "", newPassword: "" })
          toast.success("Password changed. Other devices are signed out.")
          return
        }
        setFormError(applyServerErrors(form, result, ["currentPassword", "newPassword"]))
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  function sendLink() {
    setFormError(null)
    startSending(async () => {
      const result = await sendPasswordLink().catch(() => null)
      if (result?.ok) setLinkSentTo(result.data.email)
      else setFormError((result && !result.ok && result.error.message) || SAVE_FAILED_MESSAGE)
    })
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending}>
      <UnsavedChangesGuard when={isDirty && !pending} />
      <SectionCard
        title="Password"
        description="Changing it signs you out on every other device."
        footer={
          <>
            <Button type="submit" variant="outline" loading={pending}>
              Change password
            </Button>
            <span className="text-xs leading-4 text-muted-foreground">
              Never set one, or forgot it?{" "}
              <Button type="button" variant="link" onClick={sendLink} disabled={sending}>
                Email me a link to set one
              </Button>
            </span>
          </>
        }
      >
        <FormAlert message={formError} />
        {linkSentTo ? (
          <Alert tone="info" role="status">
            <MailIcon strokeWidth={1.8} aria-hidden="true" />
            <AlertDescription>
              <p>We’ve sent a link to {linkSentTo}. Open it to choose a new password.</p>
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            form={form}
            name="currentPassword"
            label="Current password"
            type="password"
            autoComplete="current-password"
            readOnly={pending}
          />
          <FormField
            form={form}
            name="newPassword"
            label="New password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters, with a letter and a number."
            readOnly={pending}
          />
        </div>
      </SectionCard>
    </form>
  )
}
