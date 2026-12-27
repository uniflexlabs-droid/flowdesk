"use client"

import { useId, useMemo, useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { useController, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { FieldMessage, FormField } from "@/components/flowdesk/form-field"
import { UnsavedChangesGuard } from "@/components/flowdesk/navigation-guard"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { Label } from "@/components/ui/label"

import type { WorkspaceKind } from "@/modules/identity"

import { timeZoneLabel, timeZoneOptions } from "../domain/time-zones"
import { formatWorkingHours, normalizeWorkingDays, weekdayShortName } from "../domain/working-hours"
import { WEEKDAYS, workspaceSchema, type Weekday, type WorkspaceInput, type WorkspaceSettings } from "../schemas"
import { SectionCard } from "@/components/flowdesk/section-card"
import { SAVE_FAILED_MESSAGE, applyServerErrors, type WorkspaceActions } from "./settings-types"

// Settings › Workspace, the "Workspace" section (mvp-plan U12): name, time
// zone and working hours, saved together (updateWorkspace). Working hours
// feed task time (A-04, U19).

const FIELDS = ["name", "timeZone", "workingDays", "workStartsAt", "workEndsAt"] as const

export function WorkspaceForm({
  kind,
  defaults,
  save,
}: {
  kind: WorkspaceKind
  defaults: WorkspaceSettings
  save: WorkspaceActions["updateWorkspace"]
}) {
  const id = useId()
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const form = useForm<WorkspaceInput, unknown, WorkspaceSettings>({
    resolver: zodResolver(workspaceSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: defaults,
  })
  const timeZone = useController({ control: form.control, name: "timeZone" })
  const days = useController({ control: form.control, name: "workingDays" })
  const [startsAt, endsAt] = useWatch({ control: form.control, name: ["workStartsAt", "workEndsAt"] })
  const { isDirty } = form.formState

  const zones = useMemo(() => timeZoneOptions(defaults.timeZone), [defaults.timeZone])
  const now = useMemo(() => new Date(), [])
  const selectedDays = normalizeWorkingDays(days.field.value ?? [])

  function toggleDay(day: Weekday) {
    const next = selectedDays.includes(day) ? selectedDays.filter((d) => d !== day) : [...selectedDays, day]
    days.field.onChange(normalizeWorkingDays(next))
  }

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
        setFormError(applyServerErrors(form, result, FIELDS))
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  const timeZoneError = form.formState.errors.timeZone?.message
  const daysError = form.formState.errors.workingDays?.message

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending}>
      <UnsavedChangesGuard when={isDirty && !pending} />
      <SectionCard
        title="Workspace"
        description="Your name across FlowDesk, and the hours your team works."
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

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            form={form}
            name="name"
            label={kind === "freelancer" ? "Name you work under" : "Business name"}
            hint="How you appear across FlowDesk and to clients."
            autoComplete="organization"
            readOnly={pending}
          />
          <div className="grid content-start gap-2">
            <Label htmlFor={`${id}-tz`}>Time zone</Label>
            <Combobox
              items={zones}
              value={timeZone.field.value ?? null}
              onValueChange={(value) => {
                if (typeof value === "string") timeZone.field.onChange(value)
              }}
              disabled={pending}
            >
              <ComboboxInput
                id={`${id}-tz`}
                placeholder="Search time zones"
                aria-invalid={timeZoneError ? true : undefined}
                aria-describedby={timeZoneError ? `${id}-tz-error` : undefined}
                onBlur={timeZone.field.onBlur}
              />
              <ComboboxContent>
                <ComboboxEmpty>No time zones match</ComboboxEmpty>
                <ComboboxList>
                  {(zone: string) => (
                    <ComboboxItem key={zone} value={zone}>
                      {timeZoneLabel(zone, now)}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
            <FieldMessage id={`${id}-tz`} error={timeZoneError} />
          </div>
        </div>

        <fieldset className="grid gap-3" aria-describedby={`${id}-hours-note`}>
          <legend className="mb-2 text-xs leading-4 font-semibold tracking-[0.02em] text-muted-foreground">
            Working days
          </legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const on = selectedDays.includes(day)
              return (
                <Button
                  key={day}
                  type="button"
                  size="sm"
                  variant={on ? "default" : "outline"}
                  aria-pressed={on}
                  disabled={pending}
                  onClick={() => toggleDay(day)}
                  className="min-w-14"
                >
                  {weekdayShortName(day)}
                </Button>
              )
            })}
          </div>
          <FieldMessage id={`${id}-days`} error={daysError} />
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            form={form}
            name="workStartsAt"
            label="Starts"
            type="time"
            step={1800}
            inputClassName="num"
            readOnly={pending}
          />
          <FormField
            form={form}
            name="workEndsAt"
            label="Ends"
            type="time"
            step={1800}
            inputClassName="num"
            readOnly={pending}
          />
        </div>
        <p id={`${id}-hours-note`} className="text-xs leading-4 text-muted-foreground">
          {selectedDays.length > 0 && startsAt && endsAt ? (
            <>
              <span className="num">{formatWorkingHours({ days: selectedDays, startsAt, endsAt })}</span>.{" "}
            </>
          ) : null}
          Task time counts these hours only.
        </p>
      </SectionCard>
    </form>
  )
}
