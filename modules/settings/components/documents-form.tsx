"use client"

import { useId, useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { get, useController, useForm, useWatch, type Path } from "react-hook-form"
import { toast } from "sonner"

import { FieldMessage, FormField } from "@/components/flowdesk/form-field"
import { UnsavedChangesGuard } from "@/components/flowdesk/navigation-guard"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import {
  DOCUMENT_SERIES,
  INVOICE_FOOTER_MAX,
  PREFIX_MAX,
  PREFIX_RE,
  TERMS_MAX,
  formatDocumentNumber,
  normalizePrefix,
  type DocumentPrefixes,
  type ScheduleItem,
} from "../domain/documents"
import { documentDefaultsSchema, type DocumentDefaults, type DocumentDefaultsInput } from "../schemas"
import { PaymentScheduleEditor } from "./payment-schedule-editor"
import { SectionCard } from "@/components/flowdesk/section-card"
import { SettingSwitch } from "./setting-switch"
import { SAVE_FAILED_MESSAGE, applyServerErrors, type DocumentsActions } from "./settings-types"

// Settings › Documents (mvp-plan U12, §3.7, ST-03): defaults for documents
// issued from now on. Each series shows the number its next document gets,
// updating as the prefix is typed (U12-AC-04).

export type DocumentsFormValues = {
  prefixes: DocumentPrefixes
  paymentTermsDays: number
  paymentSchedule: ScheduleItem[]
  defaultTerms: string
  invoiceFooter: string
  /** Left out when the plan doesn't include reminders. */
  paymentRemindersEnabled?: boolean
}

const FIELDS = [
  ...DOCUMENT_SERIES.map((series) => `prefixes.${series.key}` as const),
  "paymentTermsDays",
  "paymentSchedule",
  "defaultTerms",
  "invoiceFooter",
  "paymentRemindersEnabled",
] as const satisfies readonly Path<DocumentDefaultsInput>[]

export function DocumentsForm({
  defaults,
  financialYearShort,
  canRemind,
  upgradePrompt,
  save,
}: {
  defaults: DocumentsFormValues
  /** "26-27": today's financial year in the workspace's time zone. */
  financialYearShort: string
  /** invoices.reminders: the plan includes automatic reminders. */
  canRemind: boolean
  /** Shown above the reminders switch when the plan doesn't include them. */
  upgradePrompt?: React.ReactNode
  save: DocumentsActions["updateDocumentDefaults"]
}) {
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const form = useForm<DocumentDefaultsInput, unknown, DocumentDefaults>({
    resolver: zodResolver(documentDefaultsSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: defaults,
  })
  const prefixes = useWatch({ control: form.control, name: "prefixes" })
  const reminders = useController({ control: form.control, name: "paymentRemindersEnabled" })
  const { isDirty } = form.formState

  const onSubmit = form.handleSubmit((values) => {
    setFormError(null)
    const typed = form.getValues()
    startTransition(async () => {
      try {
        // Without the feature the switch is locked: leave the stored value alone.
        const { paymentRemindersEnabled, ...rest } = values
        const result = await save(canRemind ? { ...rest, paymentRemindersEnabled } : rest)
        if (result.ok) {
          form.reset(typed)
          toast.success("Changes saved.")
          return
        }
        setFormError(applyServerErrors(form, result, FIELDS))
      } catch {
        setFormError(SAVE_FAILED_MESSAGE)
      }
    })
  })

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={pending} className="grid gap-6">
      <UnsavedChangesGuard when={isDirty && !pending} />
      {formError ? (
        <Alert tone="error" role="alert">
          <CircleAlertIcon strokeWidth={1.8} aria-hidden="true" />
          <AlertDescription>
            <p>{formError}</p>
          </AlertDescription>
        </Alert>
      ) : null}

      <SectionCard
        title="Numbering"
        description={`Prefixes of up to ${PREFIX_MAX} capital letters or digits. The year and number follow, and start again each April.`}
      >
        <div className="grid gap-x-4 gap-y-3" data-testid="numbering">
          {DOCUMENT_SERIES.map((series) => {
            const typed = normalizePrefix(prefixes?.[series.key] ?? "")
            return (
              <div key={series.key} className="grid items-start gap-x-4 gap-y-1 grid-cols-[9rem_minmax(0,1fr)]">
                <FormField
                  form={form}
                  name={`prefixes.${series.key}`}
                  label={series.label}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={PREFIX_MAX}
                  inputClassName="num uppercase"
                  readOnly={pending}
                />
                <p className="pt-10 text-sm leading-5 text-muted-foreground">
                  Next{" "}
                  <span className="num text-body" data-testid={`next-number-${series.key}`}>
                    {PREFIX_RE.test(typed) ? formatDocumentNumber(typed, financialYearShort, 1) : "—"}
                  </span>
                </p>
              </div>
            )
          })}
        </div>
      </SectionCard>

      <SectionCard title="Payments" description="Defaults for new quotations, scopes and invoices.">
        <FormField
          form={form}
          name="paymentTermsDays"
          label="Payment terms (days)"
          hint="Invoices are due this many days after the issue date."
          type="number"
          inputMode="numeric"
          step={1}
          inputClassName="num max-w-32"
          readOnly={pending}
        />
        <div className="grid gap-3 border-t border-line pt-5">
          <div className="grid gap-0.5">
            <p className="text-sm leading-5 font-semibold text-ink">Payment schedule</p>
            <p className="text-sm leading-5 text-muted-foreground">
              How a scope’s price is split into invoices. You can change it on each scope.
            </p>
          </div>
          <PaymentScheduleEditor form={form} disabled={pending} />
        </div>
      </SectionCard>

      <SectionCard title="Terms and footer">
        <TextareaField form={form} name="defaultTerms" label="Terms and conditions" max={TERMS_MAX} hint="Added to new quotations and scopes." disabled={pending} />
        <TextareaField form={form} name="invoiceFooter" label="Invoice footer" max={INVOICE_FOOTER_MAX} hint="A short line at the bottom of every invoice, like a thank-you note." disabled={pending} />
      </SectionCard>

      <SectionCard
        title="Payment reminders"
        footer={
          <Button type="submit" loading={pending} disabled={!isDirty}>
            Save changes
          </Button>
        }
      >
        {!canRemind ? upgradePrompt : null}
        <SettingSwitch
          label="Send payment reminders"
          description="Clients get a polite email before and after an invoice is due, until it’s paid."
          checked={canRemind ? (reminders.field.value ?? false) : false}
          onCheckedChange={reminders.field.onChange}
          disabled={!canRemind || pending}
        />
      </SectionCard>
    </form>
  )
}

function TextareaField({
  form,
  name,
  label,
  hint,
  max,
  disabled,
}: {
  form: ReturnType<typeof useForm<DocumentDefaultsInput, unknown, DocumentDefaults>>
  name: "defaultTerms" | "invoiceFooter"
  label: string
  hint: string
  max: number
  disabled?: boolean
}) {
  const id = useId()
  const error: unknown = (get(form.formState.errors, name) as { message?: unknown } | undefined)?.message
  const message = typeof error === "string" ? error : undefined
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        maxLength={max}
        readOnly={disabled}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? `${id}-error` : `${id}-hint`}
        {...form.register(name)}
      />
      <FieldMessage id={id} error={message} hint={hint} />
    </div>
  )
}
