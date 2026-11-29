"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { BriefcaseIcon, UserIcon } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"

import { FormAlert } from "@/app/auth/_components/form-alert"
import { FormField } from "@/app/auth/_components/form-field"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { SubmitButton } from "@/app/auth/_components/submit-button"
import { useAuthSubmit } from "@/app/auth/_components/use-auth-submit"
import { workspaceSchema, type WorkspaceKind } from "@/lib/auth/schemas"

import { createWorkspace } from "../actions"

export function WorkspaceForm({
  defaultKind,
  defaultName,
}: {
  defaultKind: WorkspaceKind
  defaultName: string
}) {
  const form = useForm({
    resolver: zodResolver(workspaceSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { kind: defaultKind, workspaceName: defaultName },
  })
  const submit = useAuthSubmit(form, createWorkspace)
  const kind = useWatch({ control: form.control, name: "kind" })

  return (
    <>
      {submit.banner ? <FormAlert tone={submit.banner.tone} message={submit.banner.message} /> : null}
      <form noValidate onSubmit={submit.onSubmit} aria-busy={submit.pending} className="grid gap-5.5">
        <SegmentedControl
          label="What describes you"
          value={kind}
          disabled={submit.pending}
          onChange={(value) => form.setValue("kind", value, { shouldDirty: true })}
          options={[
            { value: "business", label: "I run a business", icon: <BriefcaseIcon strokeWidth={1.8} /> },
            { value: "freelancer", label: "I'm a freelancer", icon: <UserIcon strokeWidth={1.8} /> },
          ]}
        />
        <FormField
          form={form}
          name="workspaceName"
          label={kind === "freelancer" ? "Studio or trading name" : "Business name"}
          autoComplete="organization"
          placeholder={kind === "freelancer" ? "Priya Sharma Design" : "Meraki Studio Pvt Ltd"}
          hint="You can change this later."
          readOnly={submit.pending}
        />
        <SubmitButton
          pending={submit.pending}
          label="Create workspace"
          pendingLabel="Creating workspace…"
          arrow
        />
      </form>
    </>
  )
}
