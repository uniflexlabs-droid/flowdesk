"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { useController, useForm } from "react-hook-form"
import { toast } from "sonner"

import { UnsavedChangesGuard } from "@/components/flowdesk/navigation-guard"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { portalDefaultsSchema, type PortalDefaults } from "../schemas"
import { SectionCard } from "@/components/flowdesk/section-card"
import { SettingSwitch } from "./setting-switch"
import { SAVE_FAILED_MESSAGE, type PortalActions } from "./settings-types"

// Settings › Client portal (mvp-plan U12): what a new client's portal shows.
// Each client gets a copy (U13), so changing these leaves existing clients as
// they are. Client-facing, so never gated by the plan (PR-BR-05).

const SWITCHES = [
  { name: "showInvoices", label: "Show invoices", description: "Clients see their invoices, what they owe and how to pay." },
  { name: "showProgress", label: "Show progress", description: "Clients see milestones and how far along their project is." },
  { name: "allowMessages", label: "Allow messages", description: "Clients can message your team from the portal." },
] as const

export function PortalForm({ defaults, save }: { defaults: PortalDefaults; save: PortalActions["updatePortalDefaults"] }) {
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const form = useForm<PortalDefaults>({ resolver: zodResolver(portalDefaultsSchema), defaultValues: defaults })
  const { isDirty } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      try {
        const result = await save(values)
        if (result.ok) {
          form.reset(values)
          toast.success("Changes saved.")
          return
        }
        setFormError(result.error.message)
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending}>
      <UnsavedChangesGuard when={isDirty && !pending} />
      <SectionCard
        title="New clients"
        description="You can change these for each client."
        footer={
          <Button type="submit" loading={pending} disabled={!isDirty}>
            Save changes
          </Button>
        }
      >
        {formError ? (
          <Alert tone="error" role="alert">
            <CircleAlertIcon strokeWidth={1.8} aria-hidden="true" />
            <AlertDescription>
              <p>{formError}</p>
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4">
          {SWITCHES.map((item) => (
            <PortalSwitch key={item.name} form={form} {...item} disabled={pending} />
          ))}
        </div>
      </SectionCard>
    </form>
  )
}

function PortalSwitch({
  form,
  name,
  label,
  description,
  disabled,
}: {
  form: ReturnType<typeof useForm<PortalDefaults>>
  name: keyof PortalDefaults
  label: string
  description: string
  disabled: boolean
}) {
  const { field } = useController({ control: form.control, name })
  return (
    <SettingSwitch
      label={label}
      description={description}
      checked={field.value}
      onCheckedChange={field.onChange}
      disabled={disabled}
    />
  )
}
