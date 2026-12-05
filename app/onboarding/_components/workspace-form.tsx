"use client"

import { useEffect, useId, useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { BriefcaseIcon, UserIcon } from "lucide-react"
import { useController, useForm, useWatch } from "react-hook-form"

import { FieldMessage, FormField } from "@/app/auth/_components/form-field"
import { FormAlert } from "@/app/auth/_components/form-alert"
import { SubmitButton } from "@/app/auth/_components/submit-button"
import { useAuthSubmit } from "@/app/auth/_components/use-auth-submit"
import { SegmentedControl } from "@/components/ui/segmented-control"
import {
  defaultWorkspaceName,
  hasTeamSize,
  workspaceSetupSchema,
  type TeamSizeBand,
  type WorkspaceKind,
  type WorkspaceSetup,
  type WorkspaceSetupInput,
} from "@/modules/identity"

import { setUpWorkspace } from "../actions"

// Copy from PG-01 §5 step 3 (the design's type descriptions).
const KIND_DESCRIPTIONS: Record<WorkspaceKind, { title: string; text: string }> = {
  business: {
    title: "Business",
    text: "For studios and teams. The admin assigns work and approves it before the client sees it as done.",
  },
  freelancer: {
    title: "Freelancer",
    text: "Just you, one seat. No team and no approval step: what you finish shows as done to your client right away.",
  },
}

const TEAM_SIZE_OPTIONS = [
  { value: "2-5", label: "2–5" },
  { value: "6-10", label: "6–10" },
  { value: "11-20", label: "11–20" },
  { value: "21-50", label: "21–50" },
  { value: "50+", label: "50+" },
] as const satisfies readonly { value: TeamSizeBand; label: string }[]

/** Matches <Label>: the radio groups are named by aria-label, so this is visual only. */
const GROUP_LABEL = "text-xs leading-4 font-semibold tracking-[0.02em] text-muted-foreground"

/** Focus target for react-hook-form: the group's checked option, else its first. */
function radioFocus(container: React.RefObject<HTMLDivElement | null>) {
  return {
    focus: () => {
      const radios = container.current?.querySelectorAll<HTMLElement>('[role="radio"]')
      const checked = Array.from(radios ?? []).find((radio) => radio.getAttribute("aria-checked") === "true")
      ;(checked ?? radios?.[0])?.focus()
    },
  }
}

export function WorkspaceForm({ defaultFullName }: { defaultFullName: string }) {
  const id = useId()
  const form = useForm<WorkspaceSetupInput, unknown, WorkspaceSetup>({
    resolver: zodResolver(workspaceSetupSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { fullName: defaultFullName, kind: null, workspaceName: "", teamSizeBand: null },
  })
  const submit = useAuthSubmit(form, setUpWorkspace)

  const kindGroup = useRef<HTMLDivElement>(null)
  const teamGroup = useRef<HTMLDivElement>(null)
  const kindField = useController({ control: form.control, name: "kind" })
  const teamField = useController({ control: form.control, name: "teamSizeBand" })
  const kind = useWatch({ control: form.control, name: "kind" })
  const fullName = useWatch({ control: form.control, name: "fullName" })

  // The workspace name follows the type and Your name until the person types
  // their own: Freelancer → their name, Business → empty (PG-01 §5).
  const suggested = useRef("")
  useEffect(() => {
    const current = form.getValues("workspaceName") ?? ""
    if (current !== "" && current !== suggested.current) return
    const next = defaultWorkspaceName(kind, fullName ?? "")
    suggested.current = next
    if (next !== current) {
      form.setValue("workspaceName", next, { shouldValidate: form.formState.isSubmitted })
    }
  }, [form, kind, fullName])

  const kindError = form.formState.errors.kind?.message
  const teamError = form.formState.errors.teamSizeBand?.message
  const showTeamSize = hasTeamSize(kind)

  function chooseKind(value: WorkspaceKind) {
    const validate = form.formState.isSubmitted
    kindField.field.onChange(value)
    if (!hasTeamSize(value)) form.setValue("teamSizeBand", null)
    if (validate) void form.trigger("kind")
  }

  return (
    <>
      {submit.banner ? <FormAlert tone={submit.banner.tone} message={submit.banner.message} /> : null}
      <form noValidate onSubmit={submit.onSubmit} aria-busy={submit.pending} className="grid gap-5.5">
        <FormField
          form={form}
          name="fullName"
          label="Your name"
          autoComplete="name"
          placeholder="Priya Sharma"
          readOnly={submit.pending}
        />

        <div className="grid gap-2">
          <p className={GROUP_LABEL}>Workspace type</p>
          <div ref={(node) => {
            kindGroup.current = node
            kindField.field.ref(radioFocus(kindGroup))
          }}>
            <SegmentedControl
              label="Workspace type"
              value={kind ?? null}
              disabled={submit.pending}
              invalid={Boolean(kindError)}
              describedBy={kindError ? `${id}-kind-error` : `${id}-kind-hint`}
              onChange={chooseKind}
              options={[
                { value: "business", label: "Business", icon: <BriefcaseIcon strokeWidth={1.8} /> },
                { value: "freelancer", label: "Freelancer", icon: <UserIcon strokeWidth={1.8} /> },
              ]}
            />
          </div>
          <FieldMessage
            id={`${id}-kind`}
            error={kindError}
            hint={
              <span className="grid gap-1.5">
                {(Object.keys(KIND_DESCRIPTIONS) as WorkspaceKind[]).map((value) => (
                  <span key={value}>
                    <span className="font-semibold text-ink">{KIND_DESCRIPTIONS[value].title}.</span>{" "}
                    {KIND_DESCRIPTIONS[value].text}
                  </span>
                ))}
                <span>Freelancers can switch to Business later.</span>
              </span>
            }
          />
        </div>

        <FormField
          form={form}
          name="workspaceName"
          label="Workspace name"
          autoComplete="organization"
          placeholder={kind === "freelancer" ? "Priya Sharma Design" : "Meraki Studio"}
          hint="You can change this later."
          readOnly={submit.pending}
        />

        {showTeamSize ? (
          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-3">
              <p className={GROUP_LABEL}>
                Team size <span className="font-normal">(optional)</span>
              </p>
              {teamField.field.value ? (
                <button
                  type="button"
                  disabled={submit.pending}
                  onClick={() => teamField.field.onChange(null)}
                  className="text-xs leading-4 font-medium text-muted-foreground underline-offset-4 hover:text-ink hover:underline"
                >
                  Clear
                </button>
              ) : null}
            </div>
            <div ref={(node) => {
              teamGroup.current = node
              teamField.field.ref(radioFocus(teamGroup))
            }}>
              <SegmentedControl
                label="Team size (optional)"
                value={teamField.field.value ?? null}
                disabled={submit.pending}
                invalid={Boolean(teamError)}
                describedBy={teamError ? `${id}-team-error` : `${id}-team-hint`}
                onChange={(value) => teamField.field.onChange(value)}
                options={TEAM_SIZE_OPTIONS}
              />
            </div>
            <FieldMessage id={`${id}-team`} error={teamError} hint="People in your studio, you included." />
          </div>
        ) : null}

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
