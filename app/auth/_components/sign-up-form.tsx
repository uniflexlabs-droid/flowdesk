"use client"

import { useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { BriefcaseIcon, UserIcon } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"

import { buttonVariants } from "@/components/ui/button"
import { signUp } from "@/app/auth/actions"
import { email as emailSchema, signUpSchema, type WorkspaceKind } from "@/lib/auth/schemas"

import { AuthCard } from "./auth-card"
import { Divider } from "./divider"
import { EmailCodeRequest } from "./email-code-request"
import { FormAlert } from "./form-alert"
import { FormField } from "./form-field"
import { GOOGLE_AUTH_ENABLED, GoogleButton } from "./google-button"
import { PasswordField } from "./password-field"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { SubmitButton } from "./submit-button"
import { useAuthSubmit } from "./use-auth-submit"

export function SignUpForm({ next }: { next?: string }) {
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: {
      kind: "business" as WorkspaceKind,
      fullName: "",
      email: "",
      password: "",
      workspaceName: "",
      next,
    },
  })
  const submit = useAuthSubmit(form, signUp)
  const kind = useWatch({ control: form.control, name: "kind" })
  const [linkPending, setLinkPending] = useState(false)
  const busy = submit.pending || linkPending

  const loginHref = next ? `/auth/login?next=${encodeURIComponent(next)}` : "/auth/login"

  return (
    <AuthCard title="Create your workspace" description="Free to start. No card needed.">
      {submit.banner ? <FormAlert tone={submit.banner.tone} message={submit.banner.message} /> : null}

      <form noValidate onSubmit={submit.onSubmit} aria-busy={busy} className="grid gap-5.5">
        <SegmentedControl
          label="What describes you"
          value={kind}
          disabled={busy}
          onChange={(value) => form.setValue("kind", value, { shouldDirty: true })}
          options={[
            { value: "business", label: "I run a business", icon: <BriefcaseIcon strokeWidth={1.8} /> },
            { value: "freelancer", label: "I'm a freelancer", icon: <UserIcon strokeWidth={1.8} /> },
          ]}
        />

        <FormField
          form={form}
          name="fullName"
          label="Full name"
          autoComplete="name"
          placeholder="Priya Sharma"
          readOnly={busy}
        />
        <FormField
          form={form}
          name="email"
          label="Work email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="name@company.in"
          readOnly={busy}
        />
        <PasswordField
          form={form}
          name="password"
          autoComplete="new-password"
          showStrength
          readOnly={busy}
        />
        <FormField
          form={form}
          name="workspaceName"
          label={kind === "freelancer" ? "Studio or trading name" : "Business name"}
          autoComplete="organization"
          placeholder={kind === "freelancer" ? "Priya Sharma Design" : "Meraki Studio Pvt Ltd"}
          readOnly={busy}
        />

        {/* TODO: /terms and /privacy are out of scope for this task and 404 until they exist. */}
        <p className="text-xs leading-[18px] text-muted-foreground">
          By creating an account you agree to the{" "}
          <Link href="/terms" className="font-semibold text-violet underline-offset-4 hover:underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="font-semibold text-violet underline-offset-4 hover:underline">
            Privacy policy
          </Link>
          .
        </p>

        <SubmitButton pending={submit.pending} label="Create account" pendingLabel="Creating account…" arrow />
      </form>

      <Divider />
      <div className="grid gap-3">
        {GOOGLE_AUTH_ENABLED ? <GoogleButton next={next} disabled={busy} /> : null}
        <EmailCodeRequest
          createUser
          next={next}
          disabled={busy || linkPending}
          onBanner={submit.setBanner}
          onPendingChange={setLinkPending}
          getValidEmail={async () => {
            form.clearErrors()
            const valid = await form.trigger("email", { shouldFocus: true })
            return valid ? emailSchema.parse(form.getValues("email")) : null
          }}
          onEmailError={(message) =>
            form.setError("email", { type: "server", message }, { shouldFocus: true })
          }
        />
      </div>

      <p className="text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={loginHref} className={buttonVariants({ variant: "link", className: "text-sm" })}>
          Sign in
        </Link>
      </p>
    </AuthCard>
  )
}
